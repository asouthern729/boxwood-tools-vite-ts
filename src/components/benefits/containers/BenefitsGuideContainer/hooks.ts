import { useState, useRef, useEffect, useCallback } from "react"
import { useCountedDownload } from "@components/team/utils/DownloadOdometer/hooks"
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useChatSession, heldQuery } from "@utils/hooks"
import * as AppActions from "@context/App/AppActions"
import { PAGE_SIZE } from "@components/team/utils/Pagination/utils"
import { sortGuides, hasRunningGuide, clientName, intakePayload, suggestedIntake, fieldValueKeys, matchStaff, asStaffMember, EMPTY_ROW, openEnrollmentInvalid, contactsInvalid, effectiveDateForPlanYear, EMPTY_INTAKE, ZONES } from "./utils"

// Types
import type { FocusSignal } from "@utils/hooks"
import type { QueryClient } from "@tanstack/react-query"
import type * as AppTypes from "@context/App/types"
import type { ChatAttachment } from "@components/team/utils/ChatInput/types"
import type { IntakeDraft, IntakeView, IntakeKeyName, IntakeField, SuggestedIntake, ContactRow } from "./utils"

const MANIFEST_QUERY_KEY = ["benefits-guide-manifest"]
const CHAT_SESSION_KEY = "boxwood_benefits_guide_chat_session"
const ATTACHMENT_POLL_MS = 4000
const RUNNING_POLL_MS = 5000

export const useBenefitsGuideManifest = (scope: AppTypes.BenefitsGuideScope, enabled: boolean | (() => boolean) = true) => useQuery({
  queryKey: [...MANIFEST_QUERY_KEY, scope],
  ...heldQuery(enabled, () => AppActions.getBenefitsGuideManifest(scope)),
  placeholderData: keepPreviousData,
  // Drafts and builds run a few minutes in the background; keep polling until none are left running
  refetchInterval: (query) => (hasRunningGuide(query.state.data) ? RUNNING_POLL_MS : false),
})

export const useDownloadBenefitsGuideFile = () => useCountedDownload(AppActions.downloadBenefitsGuideFile)

export const useDownloadBenefitsGuidePdf = () => useCountedDownload(AppActions.downloadBenefitsGuidePdf)

export const useDeleteBenefitsGuide = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: AppActions.deleteBenefitsGuide,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: MANIFEST_QUERY_KEY }),
  })
}

// Ids of every file any cached guide already owns, so the drop zones can let go of them
const cachedSourceIds = (queryClient: QueryClient) =>
  new Set(queryClient.getQueriesData<AppTypes.BenefitsGuideManifest>({ queryKey: MANIFEST_QUERY_KEY })
    .flatMap(([, manifest]) => manifest?.groups ?? [])
    .flatMap((group) => group.guides)
    .flatMap((guide) => guide.sources.map((source) => source.id)))

export type StagedFile = ChatAttachment & {
  id?: string
  role: AppTypes.BenefitsGuideRole
  profile?: AppTypes.BenefitsGuideAttachment["profile"]
  // e.g. "Found in 2026 Benefits Guide.pdf" on a logo pulled out of another file
  note?: string
}

const FOUND_LOGO_PREFIX = "found-"

const fromServer = (attachment: AppTypes.BenefitsGuideAttachment): Partial<StagedFile> => ({
  id: attachment.id,
  status: attachment.status,
  error: attachment.error,
  profile: attachment.profile,
})

// The files staged in each zone and the intake form that go into the next draft
export const useBenefitsFiles = () => {
  const [files, setFiles] = useState<StagedFile[]>([])
  // Only what staff typed or picked; the files fill everything else (see `intake` below)
  const [typed, setTyped] = useState<IntakeDraft>(EMPTY_INTAKE)
  // Found logos someone removed, so they don't come back on the next refetch
  const [dismissedLogos, setDismissedLogos] = useState<Set<string>>(new Set())
  const nextKey = useRef(0)

  const update = (match: (f: StagedFile) => boolean, changes: Partial<StagedFile>) =>
    setFiles((prev) => prev.map((f) => (match(f) ? { ...f, ...changes } : f)))

  const deleteOnServer = (file: StagedFile) => {
    if(file.id) AppActions.deleteBenefitsGuideAttachment(file.id).catch(() => {})
  }

  const addFiles = (role: AppTypes.BenefitsGuideRole, accepted: File[], rejected: string[]) => {
    const single = ZONES.find((zone) => zone.role === role)?.single
    const kept = single ? accepted.slice(-1) : accepted
    const rejectedChips = rejected.map((error) => ({ key: `r${ nextKey.current++ }`, role, filename: error, status: "error" as const, error }))
    const uploads = kept.map((file) => ({ key: `u${ nextKey.current++ }`, file }))
    const uploadChips = uploads.map(({ key, file }) => ({ key, role, filename: file.name, status: "uploading" as const }))

    // A new logo replaces the old one (the server only takes one per guide)
    const replacedKeys = new Set(single && uploads.length > 0 ? files.filter((f) => f.role === role).map((f) => f.key) : [])
    files.filter((f) => replacedKeys.has(f.key)).forEach(deleteOnServer)
    setFiles((prev) => [...prev.filter((f) => !replacedKeys.has(f.key)), ...rejectedChips, ...uploadChips])

    uploads.forEach(({ key, file }) => {
      AppActions.uploadBenefitsGuideAttachment(file, role)
        .then((attachment) => update((f) => f.key === key, fromServer(attachment)))
        .catch((err: Error) => update((f) => f.key === key, { status: "error", error: `${ file.name }: ${ err.message }` }))
    })

    return uploads.map(({ file }) => file.name)
  }

  const processingIds = files.filter((f) => f.status === "processing" && f.id).map((f) => f.id!).join(",")

  useEffect(() => {
    if(!processingIds) return

    const interval = setInterval(() => {
      processingIds.split(",").forEach((id) => {
        AppActions.getBenefitsGuideAttachment(id)
          .then((attachment) => update((f) => f.id === id, fromServer(attachment)))
          .catch(() => {})
      })
    }, ATTACHMENT_POLL_MS)

    return () => clearInterval(interval)
  }, [processingIds])

  const remove = (key: string) => {
    // A found logo isn't in `files`; removing it keeps it out for good
    if(key.startsWith(FOUND_LOGO_PREFIX)) {
      const id = key.slice(FOUND_LOGO_PREFIX.length)
      setDismissedLogos((prev) => new Set(prev).add(id))
      AppActions.deleteBenefitsGuideAttachment(id).catch(() => {})
      return
    }

    const file = files.find((f) => f.key === key)
    if(file) deleteOnServer(file)
    // Removing the file a logo was found in drops that logo too
    const logo = suggestionData?.logo
    if(file?.id && logo?.source.attachment_id === file.id) AppActions.deleteBenefitsGuideAttachment(logo.attachment_id).catch(() => {})
    setFiles((prev) => prev.filter((f) => f.key !== key))
  }

  // Drops chips a guide now owns (the server keeps them with it), and the intake sent with them
  const release = (ids: Set<string>) => {
    const owned = files.filter((f) => f.id && ids.has(f.id))
    if(owned.length === 0) return

    setFiles((prev) => prev.filter((f) => !f.id || !ids.has(f.id)))
    setTyped(EMPTY_INTAKE)
  }

  // The files' answers for the form, refetched as each file finishes reading. A typed value always wins,
  // and a removed file's answers drop out
  const suggestIds = files.filter((f) => f.id && f.status !== "error" && f.role !== "logo").map((f) => f.id!)
  const doneIds = files.filter((f) => f.id && f.status === "done").map((f) => f.id!)
  const { data: suggestionData } = useQuery({
    queryKey: ["benefits-intake-suggestions", suggestIds.join(","), doneIds.join(",")],
    queryFn: () => AppActions.getBenefitsGuideIntakeSuggestions(suggestIds),
    enabled: suggestIds.length > 0,
    placeholderData: keepPreviousData,
    staleTime: Infinity,
  })
  const suggested = suggestedIntake(suggestIds.length > 0 ? suggestionData : undefined, new Set(suggestIds))
  const reading = suggestIds.length > 0 ? suggestionData?.reading ?? 0 : 0

  // A logo found in last year's guide or the contribution sheet fills an empty logo zone; an uploaded
  // logo always wins, and it goes when its source file does
  const logo = suggestIds.length > 0 ? suggestionData?.logo : undefined
  const hasOwnLogo = files.some((f) => f.role === "logo" && f.status !== "error")
  const foundLogo: StagedFile[] = logo && suggestIds.includes(logo.source.attachment_id) && !dismissedLogos.has(logo.attachment_id) && !hasOwnLogo ?
    [{ key: `${ FOUND_LOGO_PREFIX }${ logo.attachment_id }`, id: logo.attachment_id, role: "logo", filename: logo.filename, status: "done", note: `Found in ${ logo.source.filename }` }] :
    []
  const allFiles = [...files, ...foundLogo]

  const readyIds = allFiles.filter((f) => f.id && f.status !== "error").map((f) => f.id!)

  // Boxwood staff for the picker. Until someone picks, it shows the people last year's guide named (if
  // they still work here), otherwise whoever is signed in
  const { data: staffData, isError: staffError, isPending: staffLoading } = useQuery({
    queryKey: ["benefits-boxwood-staff"],
    queryFn: AppActions.getBenefitsGuideBoxwoodStaff,
    staleTime: Infinity,
    retry: false,
  })
  const staff = staffData?.staff ?? []
  const suggestedBoxwood = matchStaff(suggested.boxwood, staff)
  const boxwoodCodes = typed.boxwood ?? (suggestedBoxwood.length > 0 ? suggestedBoxwood : staffData?.me ? [staffData.me] : [])
  const hrRows = typed.hr ?? (suggested.hr.length > 0 ? suggested.hr : [EMPTY_ROW])

  const intake: IntakeView = {
    values: { ...suggested.values, ...typed.values },
    include_notices: typed.include_notices,
    hr: hrRows,
    // If the staff list can't load, last year's Boxwood people go out as the files gave them
    boxwood: staffError ? suggested.boxwood.map(asStaffMember) : boxwoodCodes.map((code) => staff.find((member) => member.empcode === code)).filter((m): m is AppTypes.BenefitsGuideStaffMember => !!m),
  }

  // A field's source note only shows while nothing in it has been typed over
  const untouched = (field: IntakeField["key"]) =>
    field === "hr_contact" ? !typed.hr :
    field === "agency_contact" ? !typed.boxwood && suggestedBoxwood.length > 0 :
    fieldValueKeys(field).every((key) => !(key in typed.values))
  const sources = Object.fromEntries(Object.entries(suggested.sources).filter(([field]) => untouched(field as IntakeField["key"]))) as SuggestedIntake["sources"]
  const unconfirmed = Object.entries(sources).filter(([, source]) => source?.role === "prior_guide").map(([field]) => field)
  const payload = () => intakePayload(intake, unconfirmed)

  const setIntakeValue = (key: IntakeKeyName, value: string) =>
    setTyped((prev) => ({ ...prev, values: { ...prev.values, [key]: value } }))

  // Picking a calendar plan year carries the effective date along to that year; staff can still change it
  const setPlanYear = (value: string) =>
    setTyped((prev) => {
      const values = { ...prev.values, plan_year: value }
      const current = prev.values.effective_date ?? suggested.values.effective_date
      if(/^\d{4}$/.test(value)) values.effective_date = effectiveDateForPlanYear(current, Number(value))
      return { ...prev, values }
    })

  const setIncludeNotices = (include: boolean) =>
    setTyped((prev) => ({ ...prev, include_notices: include }))

  // Editing either list takes it over from the files from then on
  const setHrRows = (rows: ContactRow[]) => setTyped((prev) => ({ ...prev, hr: rows }))
  const setBoxwood = (codes: string[]) => setTyped((prev) => ({ ...prev, boxwood: codes }))

  const busy = files.some((f) => f.status === "uploading" || f.status === "processing")
  const hasCarrier = files.some((f) => f.role === "carrier" && f.status === "done")
  const intakeInvalid = openEnrollmentInvalid(intake.values) || contactsInvalid(intake)
  const canDraft = hasCarrier && !busy && !intakeInvalid

  return { files: allFiles, addFiles, remove, release, intake, typed: typed.values, hrTouched: !!typed.hr, boxwoodCodes, staff, staffError, staffLoading, sources, reading, payload, setIntakeValue, setPlanYear, setIncludeNotices, setHrRows, setBoxwood, readyIds, busy, canDraft, hasCarrier, intakeInvalid }
}

export type BenefitsFiles = ReturnType<typeof useBenefitsFiles>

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

const nextStep = (canDraft: boolean, hasCarrier: boolean) =>
  canDraft ? "Check the plan details if you like, then press Draft." :
  !hasCarrier ? "Add at least one carrier document to draft." :
  "Some plan details need a look (open Review details), then press Draft."

// Says so in the chat once files finish reading (files that finish together share one message), and
// when a logo turns up inside another file. Logos people drop in aren't read, so they're skipped
export const useAnnounceReadDone = (staged: BenefitsFiles, onAnnounce: (text: string) => void) => {
  const announced = useRef(new Set<string>())
  const { files, busy, canDraft, hasCarrier } = staged

  useEffect(() => {
    const fresh = files.filter((f) => f.status === "done" && !announced.current.has(f.key) && (f.key.startsWith("u") || f.key.startsWith(FOUND_LOGO_PREFIX)))
    if(fresh.length === 0) return
    fresh.forEach((f) => announced.current.add(f.key))

    const read = fresh.filter((f) => f.key.startsWith("u") && f.role !== "logo").map((f) => f.filename)
    const found = fresh.find((f) => f.key.startsWith(FOUND_LOGO_PREFIX))

    const parts = [
      read.length > 0 ? `Finished reading ${ listNames(read) }.` : null,
      found ? `I found the employer logo ${ found.note?.replace(/^Found in/, "in") ?? "" } and added it.` : null,
      read.length > 0 && !busy ? nextStep(canDraft, hasCarrier) : null,
    ]
    const text = parts.filter(Boolean).join(" ")
    if(text) onAnnounce(text)
  }, [files, busy, canDraft, hasCarrier, onAnnounce])
}

// Which guide to bring into view (and open), bumped each time so the same id can be targeted twice

export const useBenefitsGuideChat = (staged: BenefitsFiles) => {
  const queryClient = useQueryClient()
  const { messages, setMessages, sessionId, saveSession, resetSession, hasConversation } = useChatSession<AppTypes.BenefitsGuideChatMessage>(CHAT_SESSION_KEY)
  const [focus, setFocus] = useState<FocusSignal>(null)

  const announce = useCallback((text: string) => setMessages((prev) => [...prev, { role: "assistant", text }]), [setMessages])

  const guideTouched = async (guideId: string) => {
    await queryClient.invalidateQueries({ queryKey: MANIFEST_QUERY_KEY })
    staged.release(cachedSourceIds(queryClient))
    setFocus((prev) => ({ id: guideId, n: (prev?.n ?? 0) + 1 }))
  }

  // The intake rides along on every turn so the chat can use it (and pass it on if asked to draft)
  const chat = useMutation({
    mutationFn: ({ message }: { message: string }) =>
      AppActions.postBenefitsGuideChat(message, staged.readyIds, staged.payload(), sessionId),
    onSuccess: async (turn) => {
      saveSession(turn.session_id)
      announce(turn.reply || "(no reply)")
      if(turn.guide_id) await guideTouched(turn.guide_id)
    },
    onError: () => announce("Sorry, something went wrong — please try again."),
  })

  const draft = useMutation({
    mutationFn: () => AppActions.createBenefitsGuide(staged.readyIds, staged.payload()),
    onSuccess: async (guide) => {
      staged.release(new Set(guide.sources.map((source) => source.id)))
      announce(`Reading everything for ${ clientName(guide) } now — this takes about 5 minutes. The open questions will show in the list below when it's done; answer them there or here, then press Build.`)
      await guideTouched(guide.id)
    },
    onError: (err: Error) => announce(`I couldn't start the draft. ${ err.message }`),
  })

  const isPending = chat.isPending || draft.isPending

  const sendMessage = (message: string) => {
    const trimmed = message.trim()
    if(!trimmed || isPending) return

    setMessages((prev) => [...prev, { role: "user", text: trimmed }])
    chat.mutate({ message: trimmed })
  }

  const startDraft = () => {
    if(!staged.canDraft || isPending) return

    setMessages((prev) => [...prev, { role: "user", text: "Draft the benefits guide" }])
    draft.mutate()
  }

  // Waits out an in-flight turn, otherwise its reply would land in (and re-save the session of) the new chat
  const canStartNewChat = hasConversation && !isPending
  const newChat = () => {
    if(canStartNewChat) resetSession()
  }

  return { messages, sendMessage, startDraft, announce, isPending, focus, setFocus, newChat, canStartNewChat }
}

export type BenefitsGuideChat = ReturnType<typeof useBenefitsGuideChat>

export const useHandleChatPanel = (chat: BenefitsGuideChat, staged: BenefitsFiles) => {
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

export const useHandleGuideList = (focus: FocusSignal) => {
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

export const useHandleGuideSection = (guides: AppTypes.BenefitsGuideEntry[], order: string, focus: FocusSignal) => {
  const sorted = sortGuides(guides, order)
  const [page, setPage] = useState(0)
  const pageCount = Math.max(Math.ceil(sorted.length / PAGE_SIZE), 1)
  const sectionRef = useRef<HTMLDivElement>(null)

  // Jump to the page holding a guide the chat or a draft just touched (once it's in the list)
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
  const pageGuides = sorted.slice(currentPage * PAGE_SIZE, currentPage * PAGE_SIZE + PAGE_SIZE)

  return { pageGuides, currentPage, totalItems: sorted.length, setPage, sectionRef }
}

// Answers being typed for one guide. Only edits are held here; everything else follows the server,
// so a poll never overwrites what someone is typing and a save clears the edits it sent
export const useGuideAnswers = (guide: AppTypes.BenefitsGuideEntry) => {
  const queryClient = useQueryClient()
  const [edits, setEdits] = useState<Record<string, string>>({})

  const serverAnswer = (id: string) => guide.questions.find((q) => q.id === id)?.answer ?? ""
  const valueOf = (id: string) => edits[id] ?? serverAnswer(id)
  const setAnswer = (id: string, value: string) => setEdits((prev) => ({ ...prev, [id]: value }))

  const changed = Object.fromEntries(Object.entries(edits).filter(([id, value]) => value.trim() !== serverAnswer(id).trim()))
  const changedCount = Object.keys(changed).length
  const trimmed = Object.fromEntries(Object.entries(changed).map(([id, value]) => [id, value.trim()]))

  const onSaved = async () => {
    setEdits({})
    await queryClient.invalidateQueries({ queryKey: MANIFEST_QUERY_KEY })
  }

  const save = useMutation({
    mutationFn: () => AppActions.saveBenefitsGuideAnswers(guide.id, trimmed),
    onSuccess: onSaved,
  })

  const build = useMutation({
    mutationFn: () => AppActions.buildBenefitsGuide(guide.id, trimmed),
    onSuccess: onSaved,
  })

  const isPending = save.isPending || build.isPending
  const error = save.error ?? build.error

  return { valueOf, setAnswer, changedCount, save: () => save.mutate(), build: () => build.mutate(), isSaving: save.isPending, isBuilding: build.isPending, isPending, error }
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
