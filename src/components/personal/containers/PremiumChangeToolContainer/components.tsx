import trashIcon from "@assets/icons/trash/trash.svg"
import { useHandleChatScrolling, useDocumentParam, documentId } from "@utils/hooks"
import { useDownloadPersonalPremiumChangeFile, useDeletePersonalPremiumChangeFile, useHandleChatPanel, useHandleCsrGroupList, useHandleCsrSection, useHandleConfirmButton, useCopyForAms } from "./hooks"
import { AVAILABLE_MCP_TOOLS, formatTimestamp, extractPremiumChangeTable, formatCurrency, formatPercentChange, previewDocuments } from "./utils"

// Actions
import * as AppActions from "@context/App/AppActions"

// Types
import type * as AppTypes from "@context/App/types"
import type { OrderingOption } from "@components/team/utils/Ordering"
import type { WorkBook } from "xlsx"
import type { PremiumChangeRow } from "./utils"

// Components
import Preview from "@components/team/utils/DocumentPreview"
import { usePersonalCtx } from "@components/personal/context/hooks"
import { SUMMARY_ORDER_OPTIONS, filterPastRenewals, filterRenewalMonth, formatRenewalMonth, csrOptions, filterCsr, isToday, collectCreatedToday, collectSearchMatches } from "@components/commercial/context/utils"
import ClaudeDisclaimer from "@components/team/utils/ClaudeDisclaimer"
import ChatMessageText from "@components/team/utils/ChatMessageText"
import Ordering from "@components/team/utils/Ordering"
import TodayFilter from "@components/team/utils/TodayFilter"
import MonthFilter from "@components/team/utils/MonthFilter"
import CsrFilter from "@components/team/utils/CsrFilter"
import ActiveFiltersNote from "@components/team/utils/ActiveFiltersNote"
import CustomerSearch from "@components/team/utils/CustomerSearch"
import Pagination from "@components/team/utils/Pagination"
import { toastDeleted } from "@components/layout/Toast/utils"
import DownloadOdometer from "@components/team/utils/DownloadOdometer"
import SendButton from "@components/team/utils/SendButton"
import NewChatButton from "@components/team/utils/NewChatButton"
import ChatInput from "@components/team/utils/ChatInput"
import AvailableTools from "@components/team/utils/AvailableTools"
import ChatHeader from "@components/team/utils/ChatHeader"

type ChatPanelProps = {
  messages: AppTypes.PersonalPremiumChangeChatMessage[]
  onSend: (message: string) => void
  isPending: boolean
  onNewChat: () => void
  canStartNewChat: boolean
}

export const ChatPanel = ({ messages, onSend, isPending, onNewChat, canStartNewChat }: ChatPanelProps) => {
  const { messagesRef, send, draft, setDraft } = useHandleChatPanel(onSend)

  useHandleChatScrolling(messagesRef, messages, isPending)

  return (
    <div className="card border border-base-300 bg-base-100 shadow-sm">
      <div className="card-body gap-3">
        <ChatHeader />

        <AvailableTools tools={AVAILABLE_MCP_TOOLS} />

        <div
          ref={messagesRef}
          role="log"
          aria-label="Conversation with Claude"
          className="flex max-h-72 flex-col gap-1 overflow-y-auto"
          style={{ scrollbarWidth: "thin" }}>
            <ChatTip visible={messages.length === 0} />
            <ChatMsgs messages={messages} />
            <ClaudeLoading visible={isPending} />
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <ChatInput
            draft={draft}
            setDraft={setDraft}
            isPending={isPending}
            send={send}
            placeholder="Ask Claude to build a renewal premium change…" />
          <div className="flex flex-col gap-2 sm:w-32 sm:self-end">
            <NewChatButton
              disabled={!canStartNewChat}
              onClick={onNewChat} />
            <SendButton
              draft={draft}
              isPending={isPending}
              onClick={send} />
          </div>
        </div>

        <ClaudeDisclaimer />
      </div>
    </div>
  )
}

export const CsrGroupList = ({ groups, scrollSignal }: { groups: AppTypes.PersonalPremiumChangeCsrGroup[], scrollSignal: number }) => {
  const { rowRefs, highlightedFilename } = useHandleCsrGroupList(groups, scrollSignal)
  const { showPastRenewals, setShowPastRenewals, renewalMonth, setRenewalMonth, csrFilter, setCsrFilter, createdTodayOnly, setCreatedTodayOnly, searchQuery, setSearchQuery, order, setOrder } = usePersonalCtx()

  if(groups.length === 0) {
    return (
      <>
        <p className="py-8 text-center text-base-content/70">No premium change workbooks generated yet.</p>
        <DownloadOdometer tool="pl-renewal-premium-change" />
      </>
    )
  }

  // A CSR picked on another page may have nothing here, so fall back to every CSR
  const csrChoices = csrOptions(groups)
  const activeCsr = csrChoices.some((choice) => choice.value === csrFilter) ? csrFilter : ""
  const activeCsrName = csrChoices.find((choice) => choice.value === activeCsr)?.label ?? ""
  const createdToday = collectCreatedToday(groups)
  const searchResults = collectSearchMatches(groups, searchQuery)
  const searching = searchQuery.trim() !== ""
  const showCreatedToday = !searching && createdTodayOnly && createdToday.length > 0
  const sectionTitle = searching ? "Search Results" : showCreatedToday ? "Created Today" : undefined

  // Search and Created Today ignore the other filters so they never land on a filtered-out list
  const visibleGroups = searching ?
    (searchResults.length > 0 ? [{ csr_code: "__search_results__", csr_name: null, summaries: searchResults }] : []) :
    showCreatedToday ?
    [{ csr_code: "__created_today__", csr_name: null, summaries: createdToday }] :
    filterCsr(groups, activeCsr)
      .map((group) => ({ ...group, summaries: filterRenewalMonth(filterPastRenewals(group.summaries, showPastRenewals), renewalMonth) }))
      .filter((group) => group.summaries.length > 0)

  return (
    <>
      <div className="flex flex-col gap-4">
        <ListControls
          order={order}
          setOrder={setOrder}
          showPastRenewals={showPastRenewals}
          setShowPastRenewals={setShowPastRenewals}
          renewalMonth={renewalMonth}
          setRenewalMonth={setRenewalMonth}
          csrChoices={csrChoices}
          csrFilter={activeCsr}
          csrName={activeCsrName}
          setCsrFilter={setCsrFilter}
          createdTodayCount={createdToday.length}
          showCreatedToday={showCreatedToday}
          setCreatedTodayOnly={setCreatedTodayOnly}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery} />
        <NoVisibleGroupsMsg
          visible={visibleGroups.length === 0}
          renewalMonth={renewalMonth}
          csrName={activeCsrName}
          searchQuery={searchQuery} />
        {visibleGroups.map((group) => (
          <CsrSection
            key={group.csr_code ?? "__unassigned__"}
            group={group}
            title={sectionTitle}
            order={order}
            rowRefs={rowRefs.current}
            highlightedFilename={highlightedFilename}
            onDeleted={toastDeleted} />
        ))}
      </div>
      <DownloadOdometer tool="pl-renewal-premium-change" />
    </>
  )
}

type ListControlsProps = {
  order: string
  setOrder: (value: string) => void
  showPastRenewals: boolean
  setShowPastRenewals: (value: boolean) => void
  renewalMonth: string
  setRenewalMonth: (value: string) => void
  csrChoices: OrderingOption[]
  csrFilter: string
  csrName: string
  setCsrFilter: (value: string) => void
  createdTodayCount: number
  showCreatedToday: boolean
  setCreatedTodayOnly: (value: boolean) => void
  searchQuery: string
  setSearchQuery: (value: string) => void
}

const ListControls = ({ order, setOrder, showPastRenewals, setShowPastRenewals, renewalMonth, setRenewalMonth, csrChoices, csrFilter, csrName, setCsrFilter, createdTodayCount, showCreatedToday, setCreatedTodayOnly, searchQuery, setSearchQuery }: ListControlsProps) => {
  const searching = searchQuery.trim() !== ""
  const filtersLocked = searching || showCreatedToday

  return (
    <>
      <div className="flex justify-center">
        <CustomerSearch
          value={searchQuery}
          onChange={setSearchQuery} />
      </div>
      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Ordering
            value={order}
            onChange={setOrder}
            options={SUMMARY_ORDER_OPTIONS} />
          <MonthFilter
            value={renewalMonth}
            onChange={setRenewalMonth}
            disabled={filtersLocked} />
          <CsrFilter
            value={csrFilter}
            onChange={setCsrFilter}
            options={csrChoices}
            disabled={filtersLocked} />
        </div>
        <div className="flex flex-wrap items-center gap-4 self-end sm:self-auto">
          <FilterToggle
            label="Show past renewals"
            checked={showPastRenewals}
            onChange={setShowPastRenewals}
            disabled={filtersLocked} />
          <TodayFilter
            label="Created Today"
            count={createdTodayCount}
            active={showCreatedToday}
            disabled={searching}
            onChange={setCreatedTodayOnly} />
        </div>
      </div>
      <ActiveFiltersNote
        visible={!filtersLocked}
        csrName={csrName}
        renewalMonth={renewalMonth}
        onClear={() => { setRenewalMonth(""); setCsrFilter("") }} />
    </>
  )
}

type FilterToggleProps = {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  disabled: boolean
}

const FilterToggle = ({ label, checked, onChange, disabled }: FilterToggleProps) => (
  <label className="label cursor-pointer gap-2 text-sm">
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      disabled={disabled}
      className="checkbox checkbox-sm" />
    {label}
  </label>
)

type NoVisibleGroupsMsgProps = {
  visible: boolean
  renewalMonth: string
  csrName: string
  searchQuery: string
}

const NoVisibleGroupsMsg = ({ visible, renewalMonth, csrName, searchQuery }: NoVisibleGroupsMsgProps) => {
  if(!visible) return null

  const scope = [
    renewalMonth && `in ${ formatRenewalMonth(renewalMonth) }`,
    csrName && `for ${ csrName }`,
  ].filter(Boolean).join(" ")

  const msg = searchQuery.trim() ?
    `No customers or policies match "${ searchQuery.trim() }".` :
    scope ?
    `No renewals ${ scope }.` :
    "No upcoming renewals — all generated workbooks are past their renewal date."

  return (
    <p className="py-8 text-center text-base-content/70">{msg}</p>
  )
}

type CsrSectionProps = {
  group: AppTypes.PersonalPremiumChangeCsrGroup
  title?: string
  order: string
  rowRefs: Map<string, HTMLLIElement>
  highlightedFilename: string | null
  onDeleted: (clientName: string) => void
}

const CsrSection = ({ group, title, order, rowRefs, highlightedFilename, onDeleted }: CsrSectionProps) => {
  const { pageSummaries, currentPage, totalItems, setPage, sectionRef } = useHandleCsrSection(group.summaries, order)

  return (
    <div ref={sectionRef} className="card border border-base-300 bg-base-100 shadow-sm">
      <div className="card-body gap-1 p-0 py-2">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 pt-1">
          <h3 className="text-sm font-semibold text-primary">
            {title ?? group.csr_name ?? "Unassigned"}
          </h3>
          <Pagination
            page={currentPage}
            totalItems={totalItems}
            onPageChange={setPage}
            className="py-0" />
        </div>
        <ul className="divide-y divide-base-300">
          {pageSummaries.map((summary) => (
            <SummaryRow
              key={summary.filename}
              summary={summary}
              rowRefs={rowRefs}
              highlighted={summary.filename === highlightedFilename}
              onDeleted={onDeleted} />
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

type SummaryRowProps = {
  summary: AppTypes.PersonalPremiumChangeManifestEntry
  rowRefs: Map<string, HTMLLIElement>
  highlighted: boolean
  onDeleted: (clientName: string) => void
}

const SummaryRow = ({ summary, rowRefs, highlighted, onDeleted }: SummaryRowProps) => {
  const { mutate: downloadFile, isPending: isDownloading } = useDownloadPersonalPremiumChangeFile()
  const { mutate: deleteFile, isPending: isDeleting, error: deleteError } = useDeletePersonalPremiumChangeFile(() => onDeleted(summary.client_name))
  const { openDocument } = useDocumentParam()

  return (
    <li
      ref={(el) => {
        if(el) rowRefs.set(summary.filename, el)
        else rowRefs.delete(summary.filename)
      }}
      className={`flex flex-col gap-3 px-4 py-3 transition-colors duration-1000 sm:flex-row sm:items-center ${ highlighted ? "bg-base-200" : "" }`}>
      <SummaryRowDetails
        summary={summary}
        error={deleteError} />
      <div className="flex flex-col items-center gap-2 sm:items-end">
        <div className="flex flex-wrap items-center justify-center gap-2 sm:flex-nowrap">
          <DeleteButton
            isPending={isDeleting}
            onConfirm={() => deleteFile(summary.filename)} />
          <CopyForAmsButton note={summary.note} />
          <PreviewButton onClick={() => openDocument(documentId(summary))} />
          <DownloadButton
            isPending={isDownloading}
            onClick={() => downloadFile(summary.filename)} />
        </div>
        <div className="text-center text-xs text-base-content/60 italic sm:text-right">
          <CreatedAt generatedAt={summary.generated_at} />
        </div>
      </div>
    </li>
  )
}

const SummaryRowDetails = ({ summary, error }: { summary: AppTypes.PersonalPremiumChangeManifestEntry, error: Error | null }) => (
  <div className="flex w-full min-w-0 flex-col sm:w-auto sm:flex-1">
    <span className="font-semibold">{summary.client_name}</span>
    <span className="text-sm text-base-content/60 italic">Renews {summary.renewal_date_label}</span>
    <span className="text-sm text-base-content/60">{summary.polnos}</span>
    {error && <span className="text-sm text-error">{error.message}</span>}
  </div>
)

export const DocumentPreview = ({ groups }: { groups: AppTypes.PersonalPremiumChangeCsrGroup[] }) => (
  <Preview
    documents={previewDocuments(groups)}
    getFile={AppActions.getPersonalPremiumChangeFileBlob}>
      {(workbook, { term }) => <PremiumChangeTableView workbook={workbook} term={term} />}
  </Preview>
)

const PreviewButton = ({ onClick }: { onClick: () => void }) => (
  <button type="button" onClick={onClick} className="btn btn-ghost btn-sm hover:bg-secondary hover:text-white">
    Preview
  </button>
)

const CreatedAt = ({ generatedAt }: { generatedAt: string }) => {
  if(isToday(generatedAt)) return (
    <span title={formatTimestamp(generatedAt)} className="badge badge-success dark:badge-outline badge-sm cursor-default rounded-sm not-italic">
      Created Today
    </span>
  )

  return (
    <div>Created {formatTimestamp(generatedAt)}</div>
  )
}

const PremiumChangeTableView = ({ workbook, term }: { workbook: WorkBook, term: AppTypes.PersonalPremiumChangeManifestEntry["term"] }) => {
  const { headers, rows, totals } = extractPremiumChangeTable(workbook, term)

  if(rows.length === 0) return (
    <p className="py-8 text-center text-base-content/70">Couldn't find any premiums in this workbook.</p>
  )

  return (
    <table className="table-zebra table table-sm">
      <thead>
        <tr className="text-secondary">
          {headers.map((header, i) => <th key={i}>{header}</th>)}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => <PremiumChangeTableRow key={row.lob} row={row} />)}
      </tbody>
      {totals && (
        <tfoot>
          <PremiumChangeTableRow row={{ ...totals, lob: totals.lob || "Totals" }} />
        </tfoot>
      )}
    </table>
  )
}

const PremiumChangeTableRow = ({ row }: { row: PremiumChangeRow }) => (
  <tr>
    <td>{row.lob}</td>
    <td>{formatCurrency(row.current)}</td>
    <td>{formatCurrency(row.renewal)}</td>
    <td>{row.termIncrease !== null ? formatCurrency(row.termIncrease) : "—"}</td>
    <td>{row.monthlyIncrease !== null ? formatCurrency(row.monthlyIncrease) : "—"}</td>
    <td>{row.percentChange !== null ? formatPercentChange(row.percentChange) : "—"}</td>
  </tr>
)

const CopyForAmsButton = ({ note }: { note: string }) => {
  const { copied, copy } = useCopyForAms(note)

  const btnContent = copied ? "Copied!" : "Copy For AMS"

  return (
    <button
      type="button"
      onClick={copy}
      title="Copy the renewal premium change, column-aligned, for pasting into AMS360"
      className="btn btn-ghost btn-sm hover:bg-secondary hover:text-white">
        {btnContent}
    </button>
  )
}

type DeleteButtonProps = {
  isPending: boolean
  onConfirm: () => void
}

const DeleteButton = ({ isPending, onConfirm }: DeleteButtonProps) => {
  const { armed, handleClick } = useHandleConfirmButton(onConfirm)

  const btnContent = isPending ?
    <span className="loading loading-spinner loading-xs" /> :
    <img src={trashIcon} alt="Delete" className={`size-4 ${ armed ? "" : "invert dark:invert-0" }`} />

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={handleClick}
      title={armed ? "Click again to permanently delete" : "Delete this report"}
      className={`btn btn-sm btn-square ${ armed ? "btn-error" : "btn-ghost hover:bg-error/20" }`}>
        {btnContent}
    </button>
  )
}

type DownloadButtonProps = {
  isPending: boolean
  onClick: () => void
}

const DownloadButton = ({ isPending, onClick }: DownloadButtonProps) => {
  const btnContent = isPending ? "Downloading…" : "Download"

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={onClick}
      className="btn btn-neutral btn-sm hover:bg-secondary hover:text-white">
        {btnContent}
    </button>
  )
}

const ChatTip = ({ visible }: { visible: boolean }) => {
  if(!visible) return null

  return (
    <p className="text-sm text-base-content/60">
      Ask Claude to build a renewal premium change workbook for a personal lines client — e.g.
      "Build the renewal change for Jane Smith." — or search for clients with upcoming renewals.
    </p>
  )
}

const ChatMsgs = ({ messages }: { messages: AppTypes.PersonalPremiumChangeChatMessage[] }) => (
  <>
    {messages.map((message, i) => (
      <ChatMsg
        key={i}
        message={message} />
    ))}
  </>
)

const ChatMsg = ({ message }: { message: AppTypes.PersonalPremiumChangeChatMessage }) => {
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
