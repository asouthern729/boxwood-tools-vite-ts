import { useState, useRef, useEffect, useCallback, useSyncExternalStore } from "react"
import { useCountedDownload } from "@components/team/utils/DownloadOdometer/hooks"
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { usePreviewModal } from "@components/team/utils/PreviewModal/hooks"
import { useChatSession } from "@utils/hooks"
import * as AppActions from "@context/App/AppActions"
import { PAGE_SIZE } from "@components/team/utils/Pagination/utils"
import { sortAudits, hasRunningAudit, cleanDetails, sameDetails, numberIssues, detailChanges, formatNumber, parseNumber } from "./utils"

// Types
import type { QueryClient } from "@tanstack/react-query"
import type * as AppTypes from "@context/App/types"
import type { ChatAttachment } from "@components/team/utils/ChatInput/types"

const MANIFEST_QUERY_KEY = ["premium-audit-manifest"]
const CHAT_SESSION_KEY = "boxwood_premium_audit_chat_session"
const ATTACHMENT_POLL_MS = 4000
const RUNNING_POLL_MS = 5000

export const usePremiumAuditManifest = (scope: AppTypes.PremiumAuditScope) => useQuery({
  queryKey: [...MANIFEST_QUERY_KEY, scope],
  queryFn: () => AppActions.getPremiumAuditManifest(scope),
  placeholderData: keepPreviousData,
  // Drafts are read in the background; keep polling until none are left running
  refetchInterval: (query) => (hasRunningAudit(query.state.data) ? RUNNING_POLL_MS : false),
})

export const useDownloadPremiumAuditFile = () => useCountedDownload(AppActions.downloadPremiumAuditFile)

export const useDownloadPremiumAuditPdf = () => useCountedDownload(AppActions.downloadPremiumAuditPdf)

export const useDeletePremiumAudit = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: AppActions.deletePremiumAudit,
    onSuccess: (_, id) => {
      setEdit(id, null)
      return queryClient.invalidateQueries({ queryKey: MANIFEST_QUERY_KEY })
    },
  })
}

export const usePreviewPremiumAuditFile = (filename: string) =>
  usePreviewModal(useCallback(() => AppActions.getPremiumAuditFileBlob(filename, true), [filename]))

// Ids of every file any cached audit already owns, so the drop zone can let go of them
const cachedSourceIds = (queryClient: QueryClient) =>
  new Set(queryClient.getQueriesData<AppTypes.PremiumAuditManifest>({ queryKey: MANIFEST_QUERY_KEY })
    .flatMap(([, manifest]) => manifest?.groups ?? [])
    .flatMap((group) => group.audits)
    .flatMap((audit) => audit.sources.map((source) => source.id)))

export type StagedFile = ChatAttachment & {
  id?: string
  profile?: AppTypes.PremiumAuditAttachment["profile"]
}

const fromServer = (attachment: AppTypes.PremiumAuditAttachment): Partial<StagedFile> => ({
  id: attachment.id,
  status: attachment.status,
  error: attachment.error,
  profile: attachment.profile,
})

// The files staged for the next audit
export const useAuditFiles = () => {
  const [files, setFiles] = useState<StagedFile[]>([])
  const nextKey = useRef(0)

  const update = (match: (f: StagedFile) => boolean, changes: Partial<StagedFile>) =>
    setFiles((prev) => prev.map((f) => (match(f) ? { ...f, ...changes } : f)))

  const addFiles = (accepted: File[], rejected: string[]) => {
    const rejectedChips = rejected.map((error) => ({ key: `r${ nextKey.current++ }`, filename: error, status: "error" as const, error }))
    const uploads = accepted.map((file) => ({ key: `u${ nextKey.current++ }`, file }))
    const uploadChips = uploads.map(({ key, file }) => ({ key, filename: file.name, status: "uploading" as const }))
    setFiles((prev) => [...prev, ...rejectedChips, ...uploadChips])

    uploads.forEach(({ key, file }) => {
      AppActions.uploadPremiumAuditAttachment(file)
        .then((attachment) => update((f) => f.key === key, fromServer(attachment)))
        .catch((err: Error) => update((f) => f.key === key, { status: "error", error: `${ file.name }: ${ err.message }` }))
    })
  }

  const processingIds = files.filter((f) => f.status === "processing" && f.id).map((f) => f.id!).join(",")

  useEffect(() => {
    if(!processingIds) return

    const interval = setInterval(() => {
      processingIds.split(",").forEach((id) => {
        AppActions.getPremiumAuditAttachment(id)
          .then((attachment) => update((f) => f.id === id, fromServer(attachment)))
          .catch(() => {})
      })
    }, ATTACHMENT_POLL_MS)

    return () => clearInterval(interval)
  }, [processingIds])

  const remove = (key: string) => {
    const file = files.find((f) => f.key === key)
    if(file?.id) AppActions.deletePremiumAuditAttachment(file.id).catch(() => {})
    setFiles((prev) => prev.filter((f) => f.key !== key))
  }

  // Drops chips an audit now owns (the server keeps them with it)
  const release = (ids: Set<string>) => {
    setFiles((prev) => prev.filter((f) => !f.id || !ids.has(f.id)))
  }

  const readyIds = files.filter((f) => f.id && f.status !== "error").map((f) => f.id!)
  const busy = files.some((f) => f.status === "uploading" || f.status === "processing")
  const hasRead = files.some((f) => f.status === "done")
  const canDraft = hasRead && !busy

  return { files, addFiles, remove, release, readyIds, busy, canDraft, hasRead }
}

export type AuditFiles = ReturnType<typeof useAuditFiles>

const listNames = (names: string[]) =>
  names.length <= 2 ? names.join(" and ") : `${ names.slice(0, -1).join(", ") } and ${ names.at(-1) }`

export const announceReading = (names: string[]) =>
  `Reading ${ listNames(names) } — this usually takes under a minute.`

export const useAnnounceReadErrors = (files: StagedFile[], onAnnounce: (text: string) => void) => {
  const announced = useRef(new Set<string>())

  useEffect(() => {
    files
      .filter((f) => f.status === "error" && f.key.startsWith("u") && !announced.current.has(f.key))
      .forEach((f) => {
        announced.current.add(f.key)
        onAnnounce(`I couldn't read ${ f.filename }. ${ f.error?.replace(`${ f.filename }: `, "") ?? "" }`.trim())
      })
  }, [files, onAnnounce])
}

// Which audit to bring into view (and open), bumped each time so the same id can be targeted twice
export type FocusSignal = { id: string, n: number } | null

// Audits whose details are expanded on screen right now, so the chat knows which client is being looked at.
// Only the owner gets a details form, so these are always the viewer's own
const openAuditIds = new Set<string>()
const MAX_OPEN_AUDIT_IDS = 20 // The server rejects more

export const useTrackOpenAudit = (id: string, open: boolean) => {
  useEffect(() => {
    if(!open) return

    openAuditIds.add(id)
    return () => { openAuditIds.delete(id) }
  }, [id, open])
}

export const usePremiumAuditChat = (staged: AuditFiles) => {
  const queryClient = useQueryClient()
  const { messages, setMessages, sessionId, saveSession, resetSession, hasConversation } = useChatSession<AppTypes.PremiumAuditChatMessage>(CHAT_SESSION_KEY)
  const [focus, setFocus] = useState<FocusSignal>(null)

  const announce = useCallback((text: string) => setMessages((prev) => [...prev, { role: "assistant", text }]), [setMessages])

  const auditTouched = async (auditId: string) => {
    await queryClient.invalidateQueries({ queryKey: MANIFEST_QUERY_KEY })
    staged.release(cachedSourceIds(queryClient))
    setFocus((prev) => ({ id: auditId, n: (prev?.n ?? 0) + 1 }))
  }

  const chat = useMutation({
    mutationFn: ({ message, openIds }: { message: string, openIds: string[] }) => AppActions.postPremiumAuditChat(message, staged.readyIds, openIds, sessionId),
    onSuccess: async (turn) => {
      saveSession(turn.session_id)
      announce(turn.reply || "(no reply)")
      if(turn.audit_id) await auditTouched(turn.audit_id)
    },
    onError: () => announce("Sorry, something went wrong — please try again."),
  })

  const draft = useMutation({
    mutationFn: () => AppActions.createPremiumAudit(staged.readyIds),
    onSuccess: async (audit) => {
      staged.release(new Set(audit.sources.map((source) => source.id)))
      announce("Reading the audit now — this takes a minute or more. When it's done, check every figure in the list below against the carrier's statement, then press Build.")
      await auditTouched(audit.id)
    },
    onError: (err: Error) => announce(`I couldn't start the audit. ${ err.message }`),
  })

  const isPending = chat.isPending || draft.isPending

  const sendMessage = (message: string) => {
    const trimmed = message.trim()
    if(!trimmed || isPending) return

    setMessages((prev) => [...prev, { role: "user", text: trimmed }])
    chat.mutate({ message: trimmed, openIds: [...openAuditIds].slice(0, MAX_OPEN_AUDIT_IDS) })
  }

  const startDraft = () => {
    if(!staged.canDraft || isPending) return

    setMessages((prev) => [...prev, { role: "user", text: "Read the premium audit" }])
    draft.mutate()
  }

  // Waits out an in-flight turn, otherwise its reply would land in (and re-save the session of) the new chat
  const canStartNewChat = hasConversation && !isPending
  const newChat = () => {
    if(canStartNewChat) resetSession()
  }

  return { messages, sendMessage, startDraft, announce, isPending, focus, newChat, canStartNewChat }
}

export type PremiumAuditChat = ReturnType<typeof usePremiumAuditChat>

export const useHandleChatPanel = (chat: PremiumAuditChat, staged: AuditFiles) => {
  const [draft, setDraft] = useState("")
  const messagesRef = useRef<HTMLDivElement>(null)

  const send = () => {
    if(!draft.trim() || staged.busy) return
    chat.sendMessage(draft)
    setDraft("")
  }

  const canDraft = staged.canDraft && !chat.isPending
  const startDraft = () => {
    if(canDraft) chat.startDraft()
  }

  return { messagesRef, send, startDraft, canDraft, draft, setDraft }
}

export const useHandleAuditList = (focus: FocusSignal) => {
  const rowRefs = useRef(new Map<string, HTMLLIElement>())
  const lastHandled = useRef(0)
  const [highlightedId, setHighlightedId] = useState<string | null>(null)
  const highlightTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => {
    if(!focus || focus.n === lastHandled.current) return

    // The row may not be rendered until the refetched manifest lands; try again on the next render
    const row = rowRefs.current.get(focus.id)
    if(!row) return
    lastHandled.current = focus.n

    row.scrollIntoView({ behavior: "smooth", block: "center" })
    clearTimeout(highlightTimeoutRef.current)
    setHighlightedId(focus.id)
    highlightTimeoutRef.current = setTimeout(() => setHighlightedId(null), 2000)
  })

  useEffect(() => () => clearTimeout(highlightTimeoutRef.current), [])

  return { rowRefs, highlightedId }
}

export const useHandleAuditSection = (audits: AppTypes.PremiumAuditEntry[], order: string, focus: FocusSignal) => {
  const sorted = sortAudits(audits, order)
  const [page, setPage] = useState(0)
  const pageCount = Math.max(Math.ceil(sorted.length / PAGE_SIZE), 1)
  const sectionRef = useRef<HTMLDivElement>(null)

  // Jump to the page holding an audit the chat or a draft just touched (once it's in the list)
  const focusIndex = focus ? sorted.findIndex((g) => g.id === focus.id) : -1
  const focusPage = focusIndex >= 0 ? Math.floor(focusIndex / PAGE_SIZE) : -1
  const jump = focus && focusPage >= 0 ? `${ focus.n }:${ focusPage }` : null
  const [lastJump, setLastJump] = useState<string | null>(null)
  // Set while rendering, not in an effect, so the row is there when the list goes to scroll to it
  if(jump !== lastJump) {
    setLastJump(jump)
    if(jump) setPage(focusPage)
  }

  const currentPage = Math.min(page, pageCount - 1)
  const pageAudits = sorted.slice(currentPage * PAGE_SIZE, currentPage * PAGE_SIZE + PAGE_SIZE)

  return { pageAudits, currentPage, totalItems: sorted.length, setPage, sectionRef }
}

// Unsaved edits by audit id, with the server's details they started from. Kept outside the components so
// paging, searching or visiting another tool doesn't throw a half-finished review away. `lineIds` follows each
// line as others are removed: its position in the server's details, or a negative number if it was added here
type Edit = { base: AppTypes.PremiumAuditDetails, version: number, draft: AppTypes.PremiumAuditDetails, lineIds: number[] }

// What a save or build sent, and the stored edit it came from (none if nothing was changed)
type Submission = { details: AppTypes.PremiumAuditDetails, edit: Edit | undefined }

const savedLineIds = (details: AppTypes.PremiumAuditDetails) => details.lines.map((_, i) => i)

let edits: Record<string, Edit> = {}
const editListeners = new Set<() => void>()

const subscribeEdits = (listener: () => void) => {
  editListeners.add(listener)
  return () => { editListeners.delete(listener) }
}

const setEdit = (id: string, edit: Edit | null) => {
  const { [id]: _previous, ...rest } = edits
  edits = edit ? { ...rest, [id]: edit } : rest
  editListeners.forEach((listener) => listener())

  // Tied to the edits, not the page, so closing the tab from another tool still warns
  if(Object.values(edits).some(isDirty)) window.addEventListener("beforeunload", warnUnsaved)
  else window.removeEventListener("beforeunload", warnUnsaved)
}

const isDirty = (edit: Edit) => !sameDetails(edit.draft, edit.base)

const warnUnsaved = (e: BeforeUnloadEvent) => e.preventDefault()

// Puts an audit the server just returned into every cached list, so the form never flashes older details
const cacheAudit = async (queryClient: QueryClient, audit: AppTypes.PremiumAuditEntry) => {
  await queryClient.cancelQueries({ queryKey: MANIFEST_QUERY_KEY })
  queryClient.setQueriesData<AppTypes.PremiumAuditManifest>({ queryKey: MANIFEST_QUERY_KEY }, (manifest) => manifest && ({
    ...manifest,
    groups: manifest.groups.map((group) => ({ ...group, audits: group.audits.map((p) => (p.id === audit.id ? audit : p)) })),
  }))
}

const isStale = (error: Error) => "code" in error && error.code === "stale"

// The details form for one audit. Saving replaces everything on the server, so each save names the version
// it started from; if the chat or another tab got there first, the person settles it here
export const useAuditForm = (audit: AppTypes.PremiumAuditEntry, server: AppTypes.PremiumAuditDetails) => {
  const queryClient = useQueryClient()
  const serverVersion = audit.details_version
  const stored = useSyncExternalStore(subscribeEdits, () => edits[audit.id])

  // An edit typed back to where it started gives way once the server moves on
  const live = (edit: Edit | undefined) => (edit && (isDirty(edit) || edit.version === serverVersion) ? edit : undefined)
  const edit = live(stored)
  const details = edit?.draft ?? server
  const version = edit?.version ?? serverVersion
  const dirty = !!edit && isDirty(edit)
  const conflict = dirty && version !== serverVersion

  const lineIds = edit?.lineIds ?? savedLineIds(server)

  const update = (apply: (prev: Edit) => Partial<Edit>) => {
    const current = live(edits[audit.id]) ?? { base: server, version: serverVersion, draft: server, lineIds: savedLineIds(server) }
    setEdit(audit.id, { ...current, ...apply(current) })
  }

  const change = (apply: (prev: AppTypes.PremiumAuditDetails) => Partial<AppTypes.PremiumAuditDetails>) =>
    update((prev) => ({ draft: { ...prev.draft, ...apply(prev.draft) } }))

  const addLine = (line: AppTypes.PremiumAuditLine) => update(({ draft, lineIds }) => ({
    draft: { ...draft, lines: [...draft.lines, line] },
    lineIds: [...lineIds, Math.min(0, ...lineIds) - 1],
  }))

  const removeLine = (index: number) => update(({ draft, lineIds }) => ({
    draft: { ...draft, lines: draft.lines.filter((_, i) => i !== index) },
    lineIds: lineIds.filter((_, i) => i !== index),
  }))

  // The form can be paged away and back mid-save, so anything typed since then is kept, on top of what was saved
  const applySaved = async (saved: AppTypes.PremiumAuditEntry, submitted: Submission) => {
    await cacheAudit(queryClient, saved)
    const current = edits[audit.id]
    const typedSince = current && current !== submitted.edit
    setEdit(audit.id, typedSince ? {
      base: saved.details ?? submitted.details,
      version: saved.details_version,
      draft: current.draft,
      lineIds: savedLineIds(current.draft),
    } : null)
  }

  const onSuccess = () => queryClient.invalidateQueries({ queryKey: MANIFEST_QUERY_KEY })

  // Brings in the newer details; unsaved edits stay, and the form asks which to keep
  const onError = async (error: Error) => {
    if(isStale(error)) await cacheAudit(queryClient, await AppActions.getPremiumAudit(audit.id))
  }

  const saveDetails = async (submitted: Submission) => {
    const saved = await AppActions.savePremiumAuditDetails(audit.id, cleanDetails(submitted.details), version)
    await applySaved(saved, submitted)
    return saved
  }

  const save = useMutation({ mutationFn: saveDetails, onSuccess, onError })

  // Saves edits first: the server refuses a build without saying which line each problem is on, but a save
  // comes back with its issues, which then show beside their lines
  const build = useMutation({
    mutationFn: async (submitted: Submission) => {
      const current = dirty ? await saveDetails(submitted) : audit
      if(current.issues.length > 0) return

      const built = await AppActions.buildPremiumAudit(audit.id, current.details ?? server, current.details_version)
      await applySaved(built, { details: current.details ?? server, edit: dirty ? undefined : submitted.edit })
    },
    onSuccess,
    onError,
  })

  const reset = () => {
    save.reset()
    build.reset()
  }

  return {
    details, change, addLine, removeLine, lineIds, dirty, conflict,
    blockers: numberIssues(details),
    // Not while the server has details this form isn't showing: they'd point at the wrong lines
    issues: conflict ? [] : audit.issues,
    warnings: conflict ? [] : audit.warnings,
    changedElsewhere: conflict && edit ? detailChanges(edit.base, server) : [],
    save: () => { reset(); save.mutate({ details, edit: stored }) },
    build: () => { reset(); build.mutate({ details, edit: stored }) },
    discard: () => { reset(); setEdit(audit.id, null) },
    keepMine: () => { reset(); setEdit(audit.id, { base: server, version: serverVersion, draft: details, lineIds: savedLineIds(details) }) },
    isSaving: save.isPending,
    isBuilding: build.isPending,
    isPending: save.isPending || build.isPending,
    error: save.error ?? build.error,
  }
}

export type AuditForm = ReturnType<typeof useAuditForm>

// A number box keeps what was typed ("1,2" on the way to "1,234") until focus leaves, then shows it formatted
export const useNumberInput = (value: number | null, onChange: (value: number | null) => void, money: boolean) => {
  const [text, setText] = useState(() => formatNumber(value, money))
  const [shown, setShown] = useState({ value, money })
  const [editing, setEditing] = useState(false)

  // Changed from outside: discarded, saved, updated by the chat, or a different basis
  if(!Object.is(value, shown.value) || money !== shown.money) {
    setShown({ value, money })
    setText(formatNumber(value, money))
  }

  const type = (next: string) => {
    const parsed = parseNumber(next)
    setText(next)
    setShown({ value: parsed, money })
    onChange(parsed)
  }

  const blur = () => {
    setEditing(false)
    if(!Number.isNaN(value)) setText(formatNumber(value, money))
  }

  return { text, type, blur, focus: () => setEditing(true), invalid: Number.isNaN(value) && !editing }
}

export const useHasUnsavedEdits = (id: string) => {
  const edit = useSyncExternalStore(subscribeEdits, () => edits[id])
  return !!edit && isDirty(edit)
}

const CONFIRM_TIMEOUT_MS = 3000

export const useHandleConfirmButton = (onConfirm: () => void) => {
  const [armed, setArmed] = useState(false)
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(timeoutRef.current), [])

  const handleClick = () => {
    if(armed) {
      clearTimeout(timeoutRef.current)
      setArmed(false)
      onConfirm()
      return
    }

    setArmed(true)
    timeoutRef.current = setTimeout(() => setArmed(false), CONFIRM_TIMEOUT_MS)
  }

  return { armed, handleClick }
}
