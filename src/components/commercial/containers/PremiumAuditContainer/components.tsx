import { useState } from "react"
import trashIcon from "@assets/icons/trash/trash.svg"
import { useHandleChatScrolling, useDocumentParam, useListSearch } from "@utils/hooks"
import { useNeedsLookup } from "@components/team/utils/DocumentPreview/hooks"
import { useDownloadPremiumAuditFile, useDownloadPremiumAuditPdf, useDeletePremiumAudit, useHandleChatPanel, useHandleAuditList, useHandleAuditSection, useHandleConfirmButton, useHasUnsavedEdits, useAnnounceReadErrors, announceReading, usePremiumAuditManifest } from "./hooks"
import { AVAILABLE_MCP_TOOLS, ACCEPTED_FILES, AUDIT_ORDER_OPTIONS, clientName, filterAudits, changeLabel, formatTimestamp, profileSummary, previewDocuments } from "./utils"
import { isToday } from "@components/commercial/context/utils"

// Actions
import * as AppActions from "@context/App/AppActions"

// Types
import type { FocusSignal } from "@utils/hooks"
import type * as AppTypes from "@context/App/types"
import type { PremiumAuditChat, AuditFiles, StagedFile } from "./hooks"

// Components
import Preview from "@components/team/utils/DocumentPreview"
import ChatHeader from "@components/team/utils/ChatHeader"
import ClaudeDisclaimer from "@components/team/utils/ClaudeDisclaimer"
import ChatMessageText from "@components/team/utils/ChatMessageText"
import Ordering from "@components/team/utils/Ordering"
import CustomerSearch from "@components/team/utils/CustomerSearch"
import Pagination from "@components/team/utils/Pagination"
import { toastDeleted } from "@components/layout/Toast/utils"
import DownloadOdometer from "@components/team/utils/DownloadOdometer"
import SendButton from "@components/team/utils/SendButton"
import NewChatButton from "@components/team/utils/NewChatButton"
import ChatInput from "@components/team/utils/ChatInput"
import AvailableTools from "@components/team/utils/AvailableTools"
import PdfDropZone from "@components/team/utils/PdfDropZone"
import UploadControls from "@components/team/utils/UploadControls"
import DetailsForm from "./form"

type ChatPanelProps = {
  chat: PremiumAuditChat
  staged: AuditFiles
}

export const ChatPanel = ({ chat, staged }: ChatPanelProps) => {
  const { messagesRef, send, startDraft, canDraft, draft, setDraft } = useHandleChatPanel(chat, staged)
  useHandleChatScrolling(messagesRef, chat.messages, chat.isPending)
  useAnnounceReadErrors(staged.files, chat.announce)

  const addFiles = (files: File[], rejected: string[]) => {
    staged.addFiles(files, rejected)
    if(files.length > 0) chat.announce(announceReading(files.map((file) => file.name)))
  }

  return (
    <div className="card border border-base-300 bg-base-100 shadow-sm">
      <div className="card-body gap-3">
        <ChatHeader />

        <AvailableTools tools={AVAILABLE_MCP_TOOLS} />

        <StatementZone
          files={staged.files}
          onFiles={addFiles}
          onRemove={staged.remove} />

        <div
          ref={messagesRef}
          role="log"
          aria-label="Conversation with Claude"
          className="flex max-h-72 flex-col gap-1 overflow-y-auto"
          style={{ scrollbarWidth: "thin" }}>
            <ChatTip visible={chat.messages.length === 0} />
            <ChatMsgs messages={chat.messages} />
            <ClaudeLoading visible={chat.isPending} />
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <ChatInput
            draft={draft}
            setDraft={setDraft}
            isPending={chat.isPending}
            send={send}
            placeholder="Ask about the files or an audit, or press Read audit…" />
          <div className="flex flex-col gap-2 sm:w-32 sm:self-end">
            <NewChatButton
              disabled={!chat.canStartNewChat}
              onClick={chat.newChat} />
            <SendButton
              draft={staged.busy ? "" : draft}
              isPending={chat.isPending}
              onClick={send} />
          </div>
          <DraftButton
            visible={staged.files.length > 0}
            disabled={!canDraft}
            staged={staged}
            onClick={startDraft} />
        </div>

        <ClaudeDisclaimer />
      </div>
    </div>
  )
}

type DraftButtonProps = {
  visible: boolean
  disabled: boolean
  staged: AuditFiles
  onClick: () => void
}

const draftButtonState = (staged: AuditFiles) => {
  if(staged.busy) return { label: "Reading files…", title: "Waiting for the files to finish reading" }
  if(!staged.hasRead) return { label: "Read audit", title: "Add the carrier's audit statement first" }
  return { label: "Read audit", title: "Read the figures into a form to review before building" }
}

const DraftButton = ({ visible, disabled, staged, onClick }: DraftButtonProps) => {
  if(!visible) return null

  const { label, title } = draftButtonState(staged)

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      title={title}
      className="btn btn-accent w-full self-end sm:w-auto">
        {label}
    </button>
  )
}

type StatementZoneProps = {
  files: StagedFile[]
  onFiles: (files: File[], rejected: string[]) => void
  onRemove: (key: string) => void
}

const StatementZone = ({ files, onFiles, onRemove }: StatementZoneProps) => (
  <PdfDropZone
    variant="area"
    onFiles={onFiles}
    accept={ACCEPTED_FILES}
    title="Drop the carrier's audit here"
    className="flex min-h-28 flex-col gap-2 rounded-box border-2 border-dashed border-base-300 p-3">
      <div className="flex flex-col">
        <span className="text-sm font-semibold">Carrier's audit statement or worksheet</span>
        <span className="text-xs text-base-content/60">Include the declarations page or Boxwood's comparison sheet if you have it, since some carriers don't print the estimated exposures. One client at a time.</span>
      </div>
      <EmptyZoneMsg visible={files.length === 0} />
      <ul className="flex flex-col gap-1.5">
        {files.map((file) => (
          <FileChip
            key={file.key}
            file={file}
            onRemove={onRemove} />
        ))}
      </ul>
      <UploadControls
        onFiles={onFiles}
        accept={ACCEPTED_FILES}
        title="Choose the audit statement and any supporting documents"
        className="mt-auto" />
  </PdfDropZone>
)

const EmptyZoneMsg = ({ visible }: { visible: boolean }) => {
  if(!visible) return null

  return (
    <p className="m-auto text-xs text-base-content/60 italic">Drop files here</p>
  )
}

type FileChipProps = {
  file: StagedFile
  onRemove: (key: string) => void
}

const FileChip = ({ file, onRemove }: FileChipProps) => {
  const isError = file.status === "error"
  const chipStyle = isError ?
    "bg-error/10 text-error" :
    "bg-base-200"

  return (
    <li title={file.error ?? file.filename} className={`flex flex-col gap-0.5 rounded-sm px-2 py-1 text-sm ${ chipStyle }`}>
      <div className="flex items-center gap-1.5">
        <ChipStatus file={file} />
        <span className={isError ? "flex-1" : "min-w-0 flex-1 truncate"}>{isError && file.error ? file.error : file.filename}</span>
        <button
          type="button"
          aria-label={`Remove ${ file.filename }`}
          onClick={() => onRemove(file.key)}
          className="cursor-pointer opacity-60 hover:opacity-100">
            ✕
        </button>
      </div>
      <ChipProfile profile={file.profile} />
    </li>
  )
}

const ChipStatus = ({ file }: { file: StagedFile }) => {
  if(file.status === "done") return <span className="text-success">✓</span>
  if(file.status === "error") return <span>!</span>

  return <span className="loading loading-spinner loading-xs text-base-content/90" />
}

const ChipProfile = ({ profile }: { profile?: StagedFile["profile"] }) => {
  if(!profile) return null

  const summary = profileSummary(profile)
  if(!summary) return null

  return (
    <span className="truncate pl-5 text-xs text-base-content/60">{summary}</span>
  )
}

type AuditListProps = {
  manifest: AppTypes.PremiumAuditManifest
  scope: AppTypes.PremiumAuditScope
  onScopeChange: (scope: AppTypes.PremiumAuditScope) => void
  focus: FocusSignal
}

export const AuditList = ({ manifest, scope, onScopeChange, focus }: AuditListProps) => {
  const { rowRefs, highlightedId } = useHandleAuditList(focus)
  const { searchQuery, setSearchQuery, visibleGroups } = useListSearch(manifest.groups, filterAudits, (group) => group.audits, focus)
  const [order, setOrder] = useState(AUDIT_ORDER_OPTIONS[0].value)

  return (
    <>
      <div className="flex flex-col gap-4">
        <ListControls
          order={order}
          setOrder={setOrder}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          scope={scope}
          onScopeChange={onScopeChange} />
        <NoVisibleGroupsMsg
          visible={visibleGroups.length === 0}
          scope={scope}
          searchQuery={searchQuery} />
        {visibleGroups.map((group) => (
          <AuditSection
            key={group.prepared_by ?? "__unattributed__"}
            group={group}
            scope={scope}
            order={order}
            viewerSub={manifest.viewer_sub}
            rowRefs={rowRefs.current}
            highlightedId={highlightedId}
            focus={focus} />
        ))}
      </div>
      <DownloadOdometer tool="premium-audit" />
    </>
  )
}

type ListControlsProps = {
  order: string
  setOrder: (value: string) => void
  searchQuery: string
  setSearchQuery: (value: string) => void
  scope: AppTypes.PremiumAuditScope
  onScopeChange: (scope: AppTypes.PremiumAuditScope) => void
}

const ListControls = ({ order, setOrder, searchQuery, setSearchQuery, scope, onScopeChange }: ListControlsProps) => (
  <div className="flex flex-col items-center gap-4 sm:grid sm:grid-cols-[1fr_auto_1fr]">
    <div className="self-start sm:justify-self-start">
      <Ordering
        value={order}
        onChange={setOrder}
        options={AUDIT_ORDER_OPTIONS} />
    </div>
    <CustomerSearch
      value={searchQuery}
      onChange={setSearchQuery} />
    <div className="self-end sm:justify-self-end">
      <ScopeToggle
        scope={scope}
        onChange={onScopeChange} />
    </div>
  </div>
)

type NoVisibleGroupsMsgProps = {
  visible: boolean
  scope: AppTypes.PremiumAuditScope
  searchQuery: string
}

const NoVisibleGroupsMsg = ({ visible, scope, searchQuery }: NoVisibleGroupsMsgProps) => {
  if(!visible) return null

  const msg = searchQuery.trim() ?
    `No premium audits match "${ searchQuery.trim() }".` :
    scope === "mine" ?
    "You haven't started any premium audits yet." :
    "No premium audits have been started yet."

  return (
    <p className="py-8 text-center text-base-content/70">{msg}</p>
  )
}

const ScopeToggle = ({ scope, onChange }: { scope: AppTypes.PremiumAuditScope, onChange: (scope: AppTypes.PremiumAuditScope) => void }) => (
  <div className="join">
    <ScopeBtn
      label="My Audits"
      active={scope === "mine"}
      onClick={() => onChange("mine")} />
    <ScopeBtn
      label="All Audits"
      active={scope === "all"}
      onClick={() => onChange("all")} />
  </div>
)

type ScopeBtnProps = {
  label: string
  active: boolean
  onClick: () => void
}

const ScopeBtn = ({ label, active, onClick }: ScopeBtnProps) => (
  <button
    type="button"
    onClick={onClick}
    className={`btn join-item btn-sm ${ active ? "btn-secondary" : "btn-ghost" }`}>
      {label}
  </button>
)

type AuditSectionProps = {
  group: AppTypes.PremiumAuditGroup
  scope: AppTypes.PremiumAuditScope
  order: string
  viewerSub: string
  rowRefs: Map<string, HTMLLIElement>
  highlightedId: string | null
  focus: FocusSignal
}

const AuditSection = ({ group, scope, order, viewerSub, rowRefs, highlightedId, focus }: AuditSectionProps) => {
  const { pageAudits, currentPage, totalItems, setPage, sectionRef } = useHandleAuditSection(group.audits, order, focus)

  const title = scope === "mine" ?
    "Created By Me" :
    group.prepared_by ?? "No Name"

  return (
    <div ref={sectionRef} className="card border border-base-300 bg-base-100 shadow-sm">
      <div className="card-body gap-1 p-0 py-2">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 pt-1">
          <h3 className="text-sm font-semibold text-primary">{title}</h3>
          <Pagination
            page={currentPage}
            totalItems={totalItems}
            onPageChange={setPage}
            className="py-0" />
        </div>
        <ul className="divide-y divide-base-300">
          {pageAudits.map((audit) => (
            <AuditRow
              key={audit.id}
              audit={audit}
              isOwner={audit.created_by.sub === viewerSub}
              rowRefs={rowRefs}
              highlighted={audit.id === highlightedId}
              focusN={audit.id === focus?.id ? focus.n : null} />
          ))}
        </ul>
        <Pagination
          page={currentPage}
          totalItems={totalItems}
          onPageChange={setPage}
          scrollTargetRef={sectionRef} />
      </div>
    </div>
  )
}

type AuditRowProps = {
  audit: AppTypes.PremiumAuditEntry
  isOwner: boolean
  rowRefs: Map<string, HTMLLIElement>
  highlighted: boolean
  focusN: number | null
}

const AuditRow = ({ audit, isOwner, rowRefs, highlighted, focusN }: AuditRowProps) => {
  const { mutate: deleteAudit, isPending: isDeleting, error: deleteError } = useDeletePremiumAudit()

  return (
    <li
      ref={(el) => {
        if(el) rowRefs.set(audit.id, el)
        else rowRefs.delete(audit.id)
      }}
      className={`flex flex-col gap-3 px-4 py-3 transition-colors duration-1000 ${ highlighted ? "bg-base-200" : "" }`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <AuditRowDetails
          audit={audit}
          deleteError={deleteError} />
        <div className="flex flex-col items-center gap-2 sm:items-end">
          <div className="flex flex-wrap items-center justify-center gap-2 sm:flex-nowrap">
            <AuditStatus audit={audit} />
            <DeleteButton
              visible={isOwner}
              running={audit.status === "running"}
              isPending={isDeleting}
              onConfirm={() => deleteAudit(audit.id, { onSuccess: () => toastDeleted(clientName(audit)) })} />
          </div>
          <div className="flex items-center justify-center gap-2 text-xs text-base-content/60 italic sm:justify-end">
            <CreatedAt audit={audit} />
          </div>
        </div>
      </div>
      <ReviewNotes notes={audit.review_notes} />
      <AuditDownloads audit={audit} />
      {isOwner && audit.details && (
        <DetailsForm
          audit={audit}
          server={audit.details}
          focusN={focusN} />
      )}
    </li>
  )
}

const AuditStatus = ({ audit }: { audit: AppTypes.PremiumAuditEntry }) => {
  if(audit.status === "running") return (
    <span className="flex items-center gap-2 text-sm text-base-content/70">
      <span className="loading loading-spinner loading-sm text-accent" />
      Reading…
    </span>
  )

  if(audit.status === "failed") return (
    <span className="badge badge-soft badge-error badge-sm rounded-sm">Failed</span>
  )

  if(audit.stage === "draft") return (
    <span className="badge badge-soft badge-warning badge-sm rounded-sm">Ready to review</span>
  )

  if(audit.needs_rebuild) return (
    <span className="badge badge-soft badge-warning badge-sm rounded-sm">Needs rebuild</span>
  )

  return (
    <span className="badge badge-soft badge-success badge-sm rounded-sm">Built</span>
  )
}

const AuditRowDetails = ({ audit, deleteError }: { audit: AppTypes.PremiumAuditEntry, deleteError: Error | null }) => (
  <div className="flex w-full min-w-0 flex-col sm:w-auto sm:flex-1">
    <span className="font-semibold">{clientName(audit)}</span>
    <RunningMsg visible={audit.status === "running"} />
    <FailedMsg audit={audit} />
    <SourceList sources={audit.sources} />
    {deleteError && <span className="text-sm text-error">{deleteError.message}</span>}
  </div>
)

const RunningMsg = ({ visible }: { visible: boolean }) => {
  if(!visible) return null

  return (
    <span className="text-sm text-base-content/60">Reading the files in the background — usually a minute or more. You can leave this page.</span>
  )
}

const FailedMsg = ({ audit }: { audit: AppTypes.PremiumAuditEntry }) => {
  if(audit.status !== "failed") return null

  return (
    <span className="text-sm text-error">{audit.error ?? "The files couldn't be read into a draft."} Try starting a new audit.</span>
  )
}

const SourceList = ({ sources }: { sources: AppTypes.PremiumAuditEntry["sources"] }) => {
  if(sources.length === 0) return null

  return (
    <ul className="mt-1 flex flex-wrap gap-1.5">
      {sources.map((source) => (
        <li key={source.id} title={source.filename} className="badge badge-ghost badge-sm max-w-56 gap-1 rounded-sm">
          <span className="truncate">{source.filename}</span>
        </li>
      ))}
    </ul>
  )
}

// Left open: an unclear number or conflicting date has to be seen before the client reads it
const ReviewNotes = ({ notes }: { notes: string[] }) => {
  if(notes.length === 0) return null

  return (
    <div className="alert alert-warning alert-soft items-start text-sm text-base-content">
      <span aria-hidden className="font-bold text-error">!</span>
      <div>
        <p className="font-semibold">Check these against the documents</p>
        <ul className="mt-1 ml-4 list-disc">
          {notes.map((note, i) => <li key={i}>{note}</li>)}
        </ul>
      </div>
    </div>
  )
}

const AuditDownloads = ({ audit }: { audit: AppTypes.PremiumAuditEntry }) => {
  const unsaved = useHasUnsavedEdits(audit.id)
  if(!audit.document) return null

  return (
    <div className="flex flex-col gap-2 rounded-box bg-base-200/60 p-2">
      <OutdatedMsg visible={audit.needs_rebuild || unsaved} />
      <DownloadRow
        auditId={audit.id}
        doc={audit.document} />
      <LineChanges lines={audit.document.lines} />
      <p className="text-xs text-base-content/60">Nothing is sent for anyone. Download the document, check it, and send it to the client yourself.</p>
    </div>
  )
}

const OutdatedMsg = ({ visible }: { visible: boolean }) => {
  if(!visible) return null

  return (
    <p role="status" className="text-sm font-medium text-error">This document is out of date: the figures have changed since it was built. Rebuild before sending it.</p>
  )
}

const LineChanges = ({ lines }: { lines: AppTypes.PremiumAuditDocument["lines"] }) => {
  if(lines.length < 2) return null

  return (
    <ul className="flex flex-col gap-0.5 text-sm text-base-content/80">
      {lines.map((line, i) => (
        <li key={i} className="flex flex-wrap gap-x-2">
          <span>{[line.lob, line.carrier].filter(Boolean).join(" · ")}</span>
          <span className="tabular-nums">{changeLabel(line.change)}</span>
        </li>
      ))}
    </ul>
  )
}

const DownloadRow = ({ auditId, doc }: { auditId: string, doc: AppTypes.PremiumAuditDocument }) => {
  const { mutate: downloadFile, isPending: isDownloading, error: fileError } = useDownloadPremiumAuditFile()
  const { mutate: downloadPdf, isPending: isDownloadingPdf, error: pdfError } = useDownloadPremiumAuditPdf()
  const { openDocument } = useDocumentParam()
  const error = fileError ?? pdfError

  return (
    <div className="flex flex-col items-center gap-2 sm:flex-row">
      <span className="text-sm font-medium sm:flex-1">
        Premium audit review
        <span className="block text-xs font-normal text-base-content/70 tabular-nums">{[doc.policy_term, changeLabel(doc.net_change)].filter(Boolean).join(" · ")}</span>
        {error && <span className="block text-xs font-normal text-error">{error.message}</span>}
      </span>
      <div className="flex flex-wrap justify-center gap-2">
        <PreviewButton onClick={() => openDocument(auditId)} />
        <DownloadButton
          label="Word"
          title="Download as Word (.docx)"
          isPending={isDownloading}
          onClick={() => downloadFile(doc.filename)} />
        <DownloadButton
          label="PDF"
          title="Download as PDF"
          isPending={isDownloadingPdf}
          onClick={() => downloadPdf(doc.filename)} />
      </div>
    </div>
  )
}

// The page's preview modal. The list starts on the viewer's own documents, so a link to a
// colleague's is looked up among everyone's
export const DocumentPreview = ({ manifest }: { manifest: AppTypes.PremiumAuditManifest }) => {
  const documents = previewDocuments(manifest.groups)
  const everyone = usePremiumAuditManifest("all", useNeedsLookup(documents))

  return (
    <Preview
      documents={documents}
      everyone={{
        documents: previewDocuments(everyone.data?.groups ?? []),
        isSearching: everyone.isPending || everyone.isFetching,
        isError: everyone.isError,
      }}
      getFile={AppActions.getPremiumAuditFileBlob} />
  )
}

const PreviewButton = ({ onClick }: { onClick: () => void }) => (
  <button type="button" onClick={onClick} className="btn btn-ghost btn-sm hover:bg-secondary hover:text-white">
    Preview
  </button>
)

const CreatedAt = ({ audit }: { audit: AppTypes.PremiumAuditEntry }) => {
  if(isToday(audit.generated_at)) return (
    <span title={formatTimestamp(audit.generated_at)} className="badge badge-success dark:badge-outline badge-sm cursor-default rounded-sm not-italic">
      Created Today
    </span>
  )

  return (
    <div>Created {formatTimestamp(audit.generated_at)}</div>
  )
}

type DeleteButtonProps = {
  visible: boolean
  running: boolean
  isPending: boolean
  onConfirm: () => void
}

const DeleteButton = ({ visible, running, isPending, onConfirm }: DeleteButtonProps) => {
  const { armed, handleClick } = useHandleConfirmButton(onConfirm)

  if(!visible) return null

  const btnContent = isPending ?
    <span className="loading loading-spinner loading-xs" /> :
    <img src={trashIcon} alt="Delete" className={`size-4 ${ armed ? "" : "invert dark:invert-0" }`} />

  const idleTitle = running ? "Cancel and delete this premium audit" : "Delete this premium audit"

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={handleClick}
      title={armed ? "Click again to permanently delete" : idleTitle}
      className={`btn btn-sm btn-square ${ armed ? "btn-error" : "btn-ghost hover:bg-error/20" }`}>
        {btnContent}
    </button>
  )
}

type DownloadButtonProps = {
  label: string
  title: string
  isPending: boolean
  onClick: () => void
}

const DownloadButton = ({ label, title, isPending, onClick }: DownloadButtonProps) => {
  const btnContent = isPending ? "Downloading…" : label

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={onClick}
      title={title}
      className="btn btn-neutral btn-sm hover:bg-secondary hover:text-white">
        {btnContent}
    </button>
  )
}

const ChatTip = ({ visible }: { visible: boolean }) => {
  if(!visible) return null

  return (
    <p className="text-sm text-base-content/60">
      Drop the carrier's audit, then press Read audit. I'll read the figures into a form below; check them against
      the statement, fix anything that's wrong, then press Build for a document that explains the result to the client.
    </p>
  )
}

const ChatMsgs = ({ messages }: { messages: AppTypes.PremiumAuditChatMessage[] }) => (
  <>
    {messages.map((message, i) => (
      <ChatMsg
        key={i}
        message={message} />
    ))}
  </>
)

const ChatMsg = ({ message }: { message: AppTypes.PremiumAuditChatMessage }) => {
  const isUser = message.role === "user"

  const bubbleClass = isUser ?
    "bg-base-300 text-base-content" :
    "bg-accent/20 text-base-content"

  return (
    <div className={`chat ${ isUser ? "chat-end" : "chat-start" }`}>
      <ChatMsgHeader visible={message.role === "assistant"} />
      <div className={`chat-bubble whitespace-pre-wrap text-sm ${ bubbleClass }`}>
        <ChatMessageText text={message.text} />
      </div>
    </div>
  )
}

const ChatMsgHeader = ({ visible }: { visible: boolean }) => {
  if(!visible) return null

  return (
    <div className="chat-header text-xs font-semibold text-accent">Claude</div>
  )
}

const ClaudeLoading = ({ visible }: { visible: boolean }) => {
  if(!visible) return null

  return (
    <div className="chat chat-start">
      <div className="chat-header text-xs font-semibold text-accent">Claude</div>
      <div className="chat-bubble bg-accent/20">
        <span className="loading loading-dots loading-sm" />
        <span className="sr-only">Claude is working on a reply</span>
      </div>
    </div>
  )
}
