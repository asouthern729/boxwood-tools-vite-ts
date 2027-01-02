import { useState } from "react"
import trashIcon from "@assets/icons/trash/trash.svg"
import { useHandleChatScrolling, useDocumentParam, useListSearch } from "@utils/hooks"
import { useNeedsLookup } from "@components/team/utils/DocumentPreview/hooks"
import { useDownloadBenefitsGuideFile, useDownloadBenefitsGuidePdf, useDeleteBenefitsGuide, useHandleChatPanel, useHandleGuideList, useHandleGuideSection, useHandleConfirmButton, useAnnounceReadErrors, useAnnounceReadDone, useGuideAnswers, announceReading, useBenefitsGuideManifest } from "./hooks"
import { AVAILABLE_MCP_TOOLS, EMPTY_ROW, LEAVE_IT_OUT, isHeld, ZONES, INTAKE_FIELDS, CONTACT_FIELDS, CONTACT_PARTS, contactPartError, formatPhone, PLAN_YEAR_OTHER, planYearOptions, intakeCounts, calendarPlanYear, outsidePlanYear, openEnrollmentInvalid, dayAfter, GUIDE_ORDER_OPTIONS, ROLE_LABELS, clientName, filterGuides, formatTimestamp, countsSummary, groupByTopic, profileSummary, previewDocuments, overviewDocumentId } from "./utils"
import { isToday } from "@components/commercial/context/utils"

// Actions
import * as AppActions from "@context/App/AppActions"

// Types
import type { FocusSignal } from "@utils/hooks"
import type * as AppTypes from "@context/App/types"
import type { BenefitsGuideChat, BenefitsFiles, StagedFile } from "./hooks"
import type { ZoneConfig, IntakeField, IntakeKeyName, FieldSource, ContactRow } from "./utils"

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

type ChatPanelProps = {
  chat: BenefitsGuideChat
  staged: BenefitsFiles
}

export const ChatPanel = ({ chat, staged }: ChatPanelProps) => {
  const { messagesRef, send, startDraft, canDraft, draft, setDraft } = useHandleChatPanel(chat, staged)
  useHandleChatScrolling(messagesRef, chat.messages, chat.isPending)
  useAnnounceReadErrors(staged.files, chat.announce)
  useAnnounceReadDone(staged, chat.announce)

  const addFiles = (role: AppTypes.BenefitsGuideRole) => (files: File[], rejected: string[]) => {
    const names = staged.addFiles(role, files, rejected)
    // A logo isn't read, so there's nothing to wait for
    if(names.length > 0 && role !== "logo") chat.announce(announceReading(names))
  }

  return (
    <div className="card border border-base-300 bg-base-100 shadow-sm">
      <div className="card-body gap-3">
        <ChatHeader />

        <AvailableTools tools={AVAILABLE_MCP_TOOLS} />

        <div className="grid gap-3 md:grid-cols-2">
          {ZONES.map((zone) => (
            <FileZone
              key={zone.role}
              zone={zone}
              files={staged.files.filter((f) => f.role === zone.role)}
              onFiles={addFiles(zone.role)}
              onRemove={staged.remove} />
          ))}
        </div>

        <IntakeForm staged={staged} />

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
            placeholder="Ask about the documents, answer a guide's questions, or press Draft…" />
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
  staged: BenefitsFiles
  onClick: () => void
}

const draftButtonState = (staged: BenefitsFiles) => {
  if(staged.busy) return { label: "Reading files…", title: "Waiting for the files to finish reading" }
  if(!staged.hasCarrier) return { label: "Draft", title: "Add at least one carrier document first" }
  if(staged.intakeInvalid) return { label: "Draft", title: "Fix the plan details marked in amber first" }
  return { label: "Draft", title: "Read everything and list the questions to answer before building" }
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

type FileZoneProps = {
  zone: ZoneConfig
  files: StagedFile[]
  onFiles: (files: File[], rejected: string[]) => void
  onRemove: (key: string) => void
}

const FileZone = ({ zone, files, onFiles, onRemove }: FileZoneProps) => (
  <PdfDropZone
    variant="area"
    onFiles={onFiles}
    accept={zone.accept}
    title={`Drop ${ zone.label.replace(" (optional)", "").toLowerCase() } here`}
    className={`flex flex-col gap-2 rounded-box border-2 border-dashed border-base-300 p-3 ${ zone.required ? "min-h-40 md:row-span-3" : "min-h-24" }`}>
      <div className="flex flex-col">
        <span className="text-sm font-semibold">{zone.label}</span>
        <span className="text-xs text-base-content/60">{zone.hint}</span>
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
        accept={zone.accept}
        title={`Choose ${ zone.label.replace(" (optional)", "").toLowerCase() }`}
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
      <ChipNote note={file.note} />
    </li>
  )
}

const ChipStatus = ({ file }: { file: StagedFile }) => {
  if(file.status === "done") return <span className="text-success">✓</span>
  if(file.status === "error") return <span>!</span>

  return <span className="loading loading-spinner loading-xs text-base-content/90" />
}

const ChipNote = ({ note }: { note?: string }) => {
  if(!note) return null

  return (
    <span className="truncate pl-5 text-xs text-base-content/60">{note}</span>
  )
}

const ChipProfile = ({ profile }: { profile?: StagedFile["profile"] }) => {
  if(!profile) return null

  const summary = profileSummary(profile)
  if(!summary) return null

  return (
    <span className="truncate pl-5 text-xs text-base-content/60">{summary}</span>
  )
}

type IntakeFormProps = {
  staged: BenefitsFiles
}

// Collapsed to a one-line summary: the files fill most of it as they're read, so the drop zones stay the
// main thing on the page. Every field is optional; anything still missing comes back as a question
const IntakeForm = ({ staged }: IntakeFormProps) => {
  const [open, setOpen] = useState(false)
  const { values } = staged.intake

  return (
    <div className="flex flex-col gap-3 rounded-box border border-base-300 p-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="text-sm font-semibold">Plan details</span>
        <IntakeSummary staged={staged} />
        <IntakeIssues visible={staged.intakeInvalid || outsidePlanYear(values)} />
        <div className="ml-auto flex items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={staged.intake.include_notices}
              onChange={(e) => staged.setIncludeNotices(e.target.checked)}
              className="checkbox checkbox-sm" />
            Include required notices
          </label>
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((prev) => !prev)}
            className="btn btn-ghost btn-xs hover:bg-secondary hover:text-white">
              {open ? "Hide details ▴" : "Review details ▾"}
          </button>
        </div>
      </div>
      <IntakeFields
        visible={open}
        staged={staged} />
    </div>
  )
}

// "9 of 15 filled · 7 from your files", or that the files are still being read
const IntakeSummary = ({ staged }: IntakeFormProps) => {
  const { filled, total, fromFiles } = intakeCounts(staged.intake, staged.sources)

  return (
    <span className="flex items-center gap-1.5 text-xs text-base-content/60">
      <span>
        {filled} of {total} filled
        {fromFiles > 0 && <> · <span className="font-semibold text-primary">{fromFiles} from your files</span></>}
      </span>
      {staged.reading > 0 && (
        <>
          <span className="loading loading-spinner loading-xs" />
          reading {staged.reading} {staged.reading === 1 ? "file" : "files"}…
        </>
      )}
    </span>
  )
}

const IntakeIssues = ({ visible }: { visible: boolean }) => {
  if(!visible) return null

  return (
    <span className="text-xs font-medium text-accent">Some details need a look</span>
  )
}

const IntakeFields = ({ visible, staged }: { visible: boolean, staged: BenefitsFiles }) => {
  if(!visible) return null

  return (
    <>
      <span className="text-xs text-base-content/60">
        Filled from your files where they say; check anything marked, and change whatever's wrong. Anything left blank comes back as a question.
      </span>
      <div className="grid gap-x-3 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
        {INTAKE_FIELDS.map((field) => (
          <IntakeInput
            key={field.key}
            field={field}
            staged={staged} />
        ))}
      </div>
    </>
  )
}

type IntakeInputProps = {
  field: IntakeField
  staged: BenefitsFiles
}

const IntakeInput = ({ field, staged }: IntakeInputProps) => {
  const wide = ["textarea", "contact", "people", "staff"].includes(field.kind) ? "sm:col-span-2 lg:col-span-3" : ""
  const inputId = `benefits-intake-${ field.key }`

  return (
    <div className={`flex flex-col gap-1 ${ wide }`}>
      <label htmlFor={inputId} className="text-xs font-medium text-base-content/70">
        {field.label}
        {field.hint && <span className="ml-1.5 font-normal text-base-content/60 italic">{field.hint}</span>}
      </label>
      <IntakeControl
        id={inputId}
        field={field}
        staged={staged} />
      <SourceNote source={staged.sources[field.key]} />
      <DateRangeError visible={field.kind === "daterange" && openEnrollmentInvalid(staged.intake.values)} />
      <PlanYearWarning
        visible={field.key === "effective_date" && outsidePlanYear(staged.intake.values)}
        year={calendarPlanYear(staged.intake.values)} />
    </div>
  )
}

const inputClass = "input input-bordered input-sm w-full placeholder:italic"

const IntakeControl = ({ id, field, staged }: { id: string, field: IntakeField, staged: BenefitsFiles }) => {
  const { values } = staged.intake
  // Contact fields keep their value in three parts (handled in ContactInputs), never under their own key
  const key = field.key as IntakeKeyName
  const value = values[key] ?? ""
  const set = (next: string) => staged.setIntakeValue(key, next)

  if(field.kind === "contact") return (
    <ContactInputs
      id={id}
      field={field.key as ContactFieldKey}
      label={field.label}
      staged={staged} />
  )

  if(field.kind === "people") return (
    <PeopleInputs
      id={id}
      label={field.label}
      staged={staged} />
  )

  if(field.kind === "staff") return (
    <StaffPicker
      id={id}
      staged={staged} />
  )

  if(field.kind === "daterange") return (
    <div className="flex items-center gap-1.5">
      <input
        id={id}
        type="date"
        aria-label="Open enrollment starts"
        value={values.oe_start ?? ""}
        aria-invalid={openEnrollmentInvalid(values) || undefined}
        onChange={(e) => staged.setIntakeValue("oe_start", e.target.value)}
        className={inputClass} />
      <span aria-hidden className="text-base-content/60">–</span>
      <input
        type="date"
        aria-label="Open enrollment ends"
        value={values.oe_end ?? ""}
        min={values.oe_start ? dayAfter(values.oe_start) : undefined}
        aria-invalid={openEnrollmentInvalid(values) || undefined}
        onChange={(e) => staged.setIntakeValue("oe_end", e.target.value)}
        className={`${ inputClass } ${ openEnrollmentInvalid(values) ? "border-2 border-warning" : "" }`} />
    </div>
  )

  if(field.kind === "planyear") return (
    <div className="flex flex-col gap-1.5">
      <select
        id={id}
        value={value}
        onChange={(e) => staged.setPlanYear(e.target.value)}
        className="select select-bordered select-sm w-full">
          {planYearOptions().map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
      </select>
      <PlanYearOther
        visible={value === PLAN_YEAR_OTHER}
        value={values.plan_year_other ?? ""}
        onChange={(next) => staged.setIntakeValue("plan_year_other", next)} />
    </div>
  )

  if(field.kind === "select") return (
    <select
      id={id}
      value={value}
      onChange={(e) => set(e.target.value)}
      className="select select-bordered select-sm w-full">
        {field.options?.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
    </select>
  )

  if(field.kind === "textarea") return (
    <textarea
      id={id}
      value={value}
      onChange={(e) => set(e.target.value)}
      rows={3}
      placeholder={field.placeholder}
      className="textarea textarea-bordered w-full text-sm placeholder:italic" />
  )

  // No min/max: any date is allowed, and one outside a calendar plan year only gets the amber note
  if(field.kind === "date") return (
    <input
      id={id}
      type="date"
      value={value}
      onChange={(e) => set(e.target.value)}
      className={inputClass} />
  )

  return (
    <input
      id={id}
      type={field.kind === "number" ? "number" : "text"}
      min={field.kind === "number" ? 1 : undefined}
      value={value}
      onChange={(e) => set(e.target.value)}
      placeholder={field.placeholder}
      className={inputClass} />
  )
}

type ContactFieldKey = typeof CONTACT_FIELDS[number]

const CONTACT_INPUTS: { part: typeof CONTACT_PARTS[number], type: string, placeholder: string, autoComplete: string }[] = [
  { part: "name", type: "text", placeholder: "Name or department", autoComplete: "off" },
  { part: "phone", type: "tel", placeholder: "Phone", autoComplete: "off" },
  { part: "email", type: "email", placeholder: "Email", autoComplete: "off" },
]

type RowInputsProps = {
  id?: string
  label: string
  row: ContactRow
  // A bad value the files filled is marked up front; :user-invalid only fires once someone edits the box
  markBad: boolean
  onChange: (part: typeof CONTACT_PARTS[number], value: string) => void
}

// Name, phone and email side by side; all optional. A bad phone or email holds up Draft; its amber border
// and message show once the box has been left, not while it's being typed in
const RowInputs = ({ id, label, row, markBad, onChange }: RowInputsProps) => (
  <div className="grid flex-1 items-start gap-1.5 sm:grid-cols-3">
    {CONTACT_INPUTS.map(({ part, type, placeholder, autoComplete }) => {
      const value = row[part]
      const error = contactPartError(part, value)
      const filledBad = !!error && markBad

      return (
        <div key={part} className="flex flex-col">
          <input
            ref={(el) => el?.setCustomValidity(error ?? "")}
            id={part === "name" ? id : undefined}
            type={type}
            aria-label={`${ label } ${ part }`}
            autoComplete={autoComplete}
            value={value}
            onChange={(e) => onChange(part, e.target.value)}
            onBlur={part === "phone" ? () => onChange(part, formatPhone(value)) : undefined}
            placeholder={placeholder}
            className={`${ inputClass } peer user-invalid:border-2 user-invalid:border-warning ${ filledBad ? "border-2 border-warning" : "" }`} />
          <p className={`mt-1 text-xs text-accent peer-user-invalid:block ${ filledBad ? "block" : "hidden" }`}>{error}</p>
        </div>
      )
    })}
  </div>
)

type ContactInputsProps = {
  id: string
  field: ContactFieldKey
  label: string
  staged: BenefitsFiles
}

// One contact kept in three flat keys (the plan administrator)
const ContactInputs = ({ id, field, label, staged }: ContactInputsProps) => {
  const { values } = staged.intake
  const row = { name: values[`${ field }_name`] ?? "", phone: values[`${ field }_phone`] ?? "", email: values[`${ field }_email`] ?? "" }
  const markBad = CONTACT_PARTS.every((part) => !(`${ field }_${ part }` in staged.typed))

  return (
    <RowInputs
      id={id}
      label={label}
      row={row}
      markBad={markBad}
      onChange={(part, value) => staged.setIntakeValue(`${ field }_${ part }`, value)} />
  )
}

type PeopleInputsProps = {
  id: string
  label: string
  staged: BenefitsFiles
}

// The employer's people, one row each, with "+ Add person"; the first row can be cleared but not removed
const PeopleInputs = ({ id, label, staged }: PeopleInputsProps) => {
  const rows = staged.intake.hr
  const setRow = (i: number, part: typeof CONTACT_PARTS[number], value: string) =>
    staged.setHrRows(rows.map((row, j) => (j === i ? { ...row, [part]: value } : row)))

  return (
    <div className="flex flex-col gap-1.5">
      {rows.map((row, i) => (
        <div key={i} className="flex items-start gap-1.5">
          <RowInputs
            id={i === 0 ? id : undefined}
            label={`${ label } ${ i + 1 }`}
            row={row}
            markBad={!staged.hrTouched}
            onChange={(part, value) => setRow(i, part, value)} />
          <RemoveRowButton
            visible={rows.length > 1}
            label={`Remove ${ row.name || `person ${ i + 1 }` }`}
            onClick={() => staged.setHrRows(rows.filter((_, j) => j !== i))} />
        </div>
      ))}
      <AddRowButton
        label="+ Add person"
        onClick={() => staged.setHrRows([...rows, EMPTY_ROW])} />
    </div>
  )
}

// One select per Boxwood person picked, with their phone and email from AMS360 shown underneath
const StaffPicker = ({ id, staged }: { id: string, staged: BenefitsFiles }) => {
  const { staff, staffError, staffLoading, boxwoodCodes } = staged

  if(staffError) return (
    <span className="text-xs text-base-content/60 italic">
      {staged.intake.boxwood.length > 0 ?
        `Couldn't load the Boxwood staff list, so last year's contacts will be used: ${ staged.intake.boxwood.map((m) => m.name).join(", ") }.` :
        "Couldn't load the Boxwood staff list. The draft will ask who to list."}
    </span>
  )

  // Always at least one select, so there's something to pick from
  const rows = boxwoodCodes.length > 0 ? boxwoodCodes : [""]
  const setRow = (i: number, code: string) => staged.setBoxwood(rows.map((c, j) => (j === i ? code : c)).filter(Boolean))

  return (
    <div className="flex flex-col gap-1.5">
      {rows.map((code, i) => {
        const member = staff.find((m) => m.empcode === code)
        const taken = new Set(rows.filter((c, j) => c && j !== i))

        return (
          <div key={i} className="flex items-start gap-1.5">
            <div className="flex flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-3">
              <select
                id={i === 0 ? id : undefined}
                aria-label={`Boxwood contact ${ i + 1 }`}
                value={code}
                onChange={(e) => setRow(i, e.target.value)}
                className="select select-bordered select-sm w-full sm:max-w-xs">
                  <option value="">{staffLoading ? "Loading staff…" : staff.length === 0 ? "No active staff found" : "Choose a Boxwood contact"}</option>
                  {staff.filter((m) => !taken.has(m.empcode)).map((m) => (
                    <option key={m.empcode} value={m.empcode}>{m.title ? `${ m.name } — ${ m.title }` : m.name}</option>
                  ))}
              </select>
              <StaffDetails member={member} />
            </div>
            <RemoveRowButton
              visible={rows.length > 1}
              label={`Remove ${ member?.name ?? `contact ${ i + 1 }` }`}
              onClick={() => staged.setBoxwood(rows.filter((_, j) => j !== i).filter(Boolean))} />
          </div>
        )
      })}
      <AddRowButton
        label="+ Add Boxwood contact"
        visible={rows.every(Boolean) && rows.length < staff.length}
        onClick={() => staged.setBoxwood([...rows, ""])} />
    </div>
  )
}

const StaffDetails = ({ member }: { member?: AppTypes.BenefitsGuideStaffMember }) => {
  if(!member) return null

  return (
    <span className="truncate text-xs text-base-content/60">{[member.phone, member.email].filter(Boolean).join(" · ")}</span>
  )
}

const RemoveRowButton = ({ visible, label, onClick }: { visible: boolean, label: string, onClick: () => void }) => {
  if(!visible) return null

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="btn btn-ghost btn-sm btn-square shrink-0 opacity-60 hover:opacity-100">
        ✕
    </button>
  )
}

const AddRowButton = ({ label, visible = true, onClick }: { label: string, visible?: boolean, onClick: () => void }) => {
  if(!visible) return null

  return (
    <button
      type="button"
      onClick={onClick}
      className="btn btn-ghost btn-xs self-start text-primary hover:bg-secondary hover:text-white">
        {label}
    </button>
  )
}

type PlanYearOtherProps = {
  visible: boolean
  value: string
  onChange: (value: string) => void
}

const PlanYearOther = ({ visible, value, onChange }: PlanYearOtherProps) => {
  if(!visible) return null

  return (
    <input
      type="text"
      aria-label="Plan year (mid-year or other)"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder="e.g. 7/1/2026 – 6/30/2027"
      className={inputClass} />
  )
}

const DateRangeError = ({ visible }: { visible: boolean }) => {
  if(!visible) return null

  return (
    <span role="alert" className="text-xs text-accent">The end date has to be after the start date.</span>
  )
}

// Amber note under the effective date when it isn't in the chosen calendar plan year; doesn't block Draft
const PlanYearWarning = ({ visible, year }: { visible: boolean, year: number | null }) => {
  if(!visible) return null

  return (
    <span role="status" className="text-xs text-accent">Outside the {year} plan year — check this before drafting.</span>
  )
}

// "from 2027 Renewal.pdf" under a value the files filled; values from last year's guide ask to be checked
// (contacts, company ID and the like change year to year), and disagreeing files list the alternatives
const SourceNote = ({ source }: { source?: FieldSource }) => {
  if(!source) return null

  const priorGuide = source.role === "prior_guide"

  return (
    <span className="flex flex-col pl-2 text-xs">
      <span className={`truncate ${ priorGuide ? "text-accent" : "text-base-content/60" }`} title={source.filename}>
        {priorGuide ?
          "From last year's guide — check it" :
          <><span className="italic">From</span> <span className="font-semibold text-primary">{source.filename}</span></>}
      </span>
      <FilesDisagree others={source.others} />
    </span>
  )
}

const FilesDisagree = ({ others }: { others: FieldSource["others"] }) => {
  if(others.length === 0) return null

  return (
    <details className="text-base-content/60">
      <summary className="cursor-pointer text-accent">Files disagree ({others.length + 1})</summary>
      <ul className="mt-0.5 ml-4 list-disc">
        {others.map((other, i) => (
          <li key={i}><span className="font-medium text-base-content/80">{other.label}</span> in {other.filename}</li>
        ))}
      </ul>
    </details>
  )
}

type GuideListProps = {
  manifest: AppTypes.BenefitsGuideManifest
  scope: AppTypes.BenefitsGuideScope
  onScopeChange: (scope: AppTypes.BenefitsGuideScope) => void
  focus: FocusSignal
}

export const GuideList = ({ manifest, scope, onScopeChange, focus }: GuideListProps) => {
  const { rowRefs, highlightedId } = useHandleGuideList(focus)
  const { searchQuery, setSearchQuery, visibleGroups } = useListSearch(manifest.groups, filterGuides, (group) => group.guides, focus)
  const [order, setOrder] = useState(GUIDE_ORDER_OPTIONS[0].value)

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
          <GuideSection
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
      <DownloadOdometer tool="benefits-guide" />
    </>
  )
}

type ListControlsProps = {
  order: string
  setOrder: (value: string) => void
  searchQuery: string
  setSearchQuery: (value: string) => void
  scope: AppTypes.BenefitsGuideScope
  onScopeChange: (scope: AppTypes.BenefitsGuideScope) => void
}

const ListControls = ({ order, setOrder, searchQuery, setSearchQuery, scope, onScopeChange }: ListControlsProps) => (
  <div className="flex flex-col items-center gap-4 sm:grid sm:grid-cols-[1fr_auto_1fr]">
    <div className="self-start sm:justify-self-start">
      <Ordering
        value={order}
        onChange={setOrder}
        options={GUIDE_ORDER_OPTIONS} />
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
  scope: AppTypes.BenefitsGuideScope
  searchQuery: string
}

const NoVisibleGroupsMsg = ({ visible, scope, searchQuery }: NoVisibleGroupsMsgProps) => {
  if(!visible) return null

  const msg = searchQuery.trim() ?
    `No benefits guides match "${ searchQuery.trim() }".` :
    scope === "mine" ?
    "You haven't started any benefits guides yet." :
    "No benefits guides have been started yet."

  return (
    <p className="py-8 text-center text-base-content/70">{msg}</p>
  )
}

const ScopeToggle = ({ scope, onChange }: { scope: AppTypes.BenefitsGuideScope, onChange: (scope: AppTypes.BenefitsGuideScope) => void }) => (
  <div className="join">
    <ScopeBtn
      label="My Guides"
      active={scope === "mine"}
      onClick={() => onChange("mine")} />
    <ScopeBtn
      label="All Guides"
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

type GuideSectionProps = {
  group: AppTypes.BenefitsGuideGroup
  scope: AppTypes.BenefitsGuideScope
  order: string
  viewerSub: string
  rowRefs: Map<string, HTMLLIElement>
  highlightedId: string | null
  focus: FocusSignal
}

const GuideSection = ({ group, scope, order, viewerSub, rowRefs, highlightedId, focus }: GuideSectionProps) => {
  const { pageGuides, currentPage, totalItems, setPage, sectionRef } = useHandleGuideSection(group.guides, order, focus)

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
          {pageGuides.map((guide) => (
            <GuideRow
              key={guide.id}
              guide={guide}
              isOwner={guide.created_by.sub === viewerSub}
              rowRefs={rowRefs}
              highlighted={guide.id === highlightedId}
              focused={guide.id === focus?.id} />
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

type GuideRowProps = {
  guide: AppTypes.BenefitsGuideEntry
  isOwner: boolean
  rowRefs: Map<string, HTMLLIElement>
  highlighted: boolean
  focused: boolean
}

const GuideRow = ({ guide, isOwner, rowRefs, highlighted, focused }: GuideRowProps) => {
  const { mutate: deleteGuide, isPending: isDeleting, error: deleteError } = useDeleteBenefitsGuide()

  return (
    <li
      ref={(el) => {
        if(el) rowRefs.set(guide.id, el)
        else rowRefs.delete(guide.id)
      }}
      className={`flex flex-col gap-3 px-4 py-3 transition-colors duration-1000 ${ highlighted ? "bg-base-200" : "" }`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <GuideRowDetails
          guide={guide}
          deleteError={deleteError} />
        <div className="flex flex-col items-center gap-2 sm:items-end">
          <div className="flex flex-wrap items-center justify-center gap-2 sm:flex-nowrap">
            <GuideStatus guide={guide} />
            <DeleteButton
              visible={isOwner}
              running={guide.status === "running"}
              isPending={isDeleting}
              onConfirm={() => deleteGuide(guide.id, { onSuccess: () => toastDeleted(clientName(guide)) })} />
          </div>
          <div className="flex items-center justify-center gap-2 text-xs text-base-content/60 italic sm:justify-end">
            <CreatedAt guide={guide} />
          </div>
        </div>
      </div>
      <ComplianceNotice guide={guide} />
      <GuideDownloads guide={guide} />
      <QuestionsPanel
        guide={guide}
        isOwner={isOwner}
        focused={focused} />
    </li>
  )
}

const GuideStatus = ({ guide }: { guide: AppTypes.BenefitsGuideEntry }) => {
  if(guide.status === "running") return (
    <span className="flex items-center gap-2 text-sm text-base-content/70">
      <span className="loading loading-spinner loading-sm text-accent" />
      {guide.stage === "built" ? "Rebuilding…" : guide.questions.length > 0 ? "Building…" : "Drafting…"}
    </span>
  )

  if(isHeld(guide)) return (
    <span className="badge badge-soft badge-warning badge-sm rounded-sm">Needs answers</span>
  )

  if(guide.status === "failed") return (
    <span className="badge badge-soft badge-error badge-sm rounded-sm">Failed</span>
  )

  if(guide.stage === "draft") return (
    <span className="badge badge-soft badge-warning badge-sm rounded-sm">Questions ready</span>
  )

  return (
    <span className="badge badge-soft badge-success badge-sm rounded-sm">Built</span>
  )
}

const GuideRowDetails = ({ guide, deleteError }: { guide: AppTypes.BenefitsGuideEntry, deleteError: Error | null }) => (
  <div className="flex w-full min-w-0 flex-col sm:w-auto sm:flex-1">
    <span className="font-semibold">{clientName(guide)}</span>
    <RunningMsg guide={guide} />
    <FailedMsg guide={guide} />
    <Counts guide={guide} />
    <NoticeList
      title="Warnings"
      items={guide.warnings}
      tone="warning" />
    <NoticeList
      title="Source conflicts"
      items={guide.discrepancies}
      tone="error" />
    <NoticeList
      title="What's changed"
      items={guide.changes}
      tone="info" />
    <SourceList sources={guide.sources} />
    {deleteError && <span className="text-sm text-error">{deleteError.message}</span>}
  </div>
)

const RunningMsg = ({ guide }: { guide: AppTypes.BenefitsGuideEntry }) => {
  if(guide.status !== "running") return null

  const msg = guide.questions.length === 0 ?
    "Reading the documents in the background — usually about 5 minutes. You can leave this page." :
    "Building the guide and overview in the background — usually 2–3 minutes. You can leave this page."

  return (
    <span className="text-sm text-base-content/60">{msg}</span>
  )
}

const FailedMsg = ({ guide }: { guide: AppTypes.BenefitsGuideEntry }) => {
  if(guide.status !== "failed") return null

  if(isHeld(guide)) return (
    <span className="text-sm text-accent">
      {guide.error ?? "A few details still need an answer before the guide can be built."}
      {guide.files ? " The last build is still below." : ""}
    </span>
  )

  const retry = guide.files ?
    "The last good build is still below; try building again." :
    guide.questions.length > 0 ? "Try building again." : "Try starting a new draft."

  return (
    <span className="text-sm text-error">{guide.error ?? "The guide didn't finish."} {retry}</span>
  )
}

// e.g. "14 questions · 5 open"
const Counts = ({ guide }: { guide: AppTypes.BenefitsGuideEntry }) => {
  const summary = countsSummary(guide)
  if(!summary) return null

  return (
    <span className="text-sm text-base-content/70">{summary}</span>
  )
}

const NOTICE_TONES = {
  warning: "text-accent",
  error: "text-error",
  info: "text-info",
}

type NoticeListProps = {
  title: string
  items: string[]
  tone: keyof typeof NOTICE_TONES
}

// Collapsed to a one-line count so a long list doesn't push the next guide off screen
const NoticeList = ({ title, items, tone }: NoticeListProps) => {
  if(items.length === 0) return null

  return (
    <details className="mt-1 text-sm">
      <summary className={`cursor-pointer font-medium ${ NOTICE_TONES[tone] }`}>{title} ({items.length})</summary>
      <ul className="mt-1 ml-5 list-disc text-base-content/80">
        {items.map((item, i) => <li key={i}>{item}</li>)}
      </ul>
    </details>
  )
}

const SourceList = ({ sources }: { sources: AppTypes.BenefitsGuideEntry["sources"] }) => {
  if(sources.length === 0) return null

  return (
    <ul className="mt-1 flex flex-wrap gap-1.5">
      {sources.map((source) => (
        <li key={source.id} title={`${ ROLE_LABELS[source.role] }: ${ source.filename }`} className="badge badge-ghost badge-sm max-w-56 gap-1 rounded-sm">
          <span className="text-base-content/60">{ROLE_LABELS[source.role]}</span>
          <span className="truncate">{source.filename}</span>
        </li>
      ))}
    </ul>
  )
}

// Notices need a compliance review before the guide goes out; the backend sends this whenever they're included
const ComplianceNotice = ({ guide }: { guide: AppTypes.BenefitsGuideEntry }) => {
  if(!guide.files || !guide.compliance_notice) return null

  return (
    <div role="alert" className="alert alert-warning alert-soft items-start text-sm">
      <span aria-hidden className="font-bold">!</span>
      <span>{guide.compliance_notice}</span>
    </div>
  )
}

const GuideDownloads = ({ guide }: { guide: AppTypes.BenefitsGuideEntry }) => {
  if(!guide.files) return null

  return (
    <div className="flex flex-col gap-2 rounded-box bg-base-200/60 p-2">
      <DownloadRow
        label="Benefits Guide"
        pages={guide.pages?.guide}
        docId={guide.id}
        filename={guide.files.guide} />
      <DownloadRow
        label="2-Page Overview"
        pages={guide.pages?.overview}
        docId={overviewDocumentId(guide)}
        filename={guide.files.overview} />
    </div>
  )
}

type DownloadRowProps = {
  label: string
  pages?: number
  docId: string
  filename: string
}

const DownloadRow = ({ label, pages, docId, filename }: DownloadRowProps) => {
  const { mutate: downloadFile, isPending: isDownloading } = useDownloadBenefitsGuideFile()
  const { mutate: downloadPdf, isPending: isDownloadingPdf, error: pdfError } = useDownloadBenefitsGuidePdf()
  const { openDocument } = useDocumentParam()

  return (
    <div className="flex flex-col items-center gap-2 sm:flex-row">
      <span className="text-sm font-medium sm:flex-1">
        {label}
        {pages != null && <span className="ml-2 text-xs font-normal text-base-content/60">{pages} pp</span>}
      </span>
      <div className="flex flex-wrap justify-center gap-2">
        <PreviewButton onClick={() => openDocument(docId)} />
        <DownloadButton
          label="Word"
          title="Download as Word (.docx)"
          isPending={isDownloading}
          onClick={() => downloadFile(filename)} />
        <DownloadButton
          label="PDF"
          title={pdfError?.message ?? "Download as PDF"}
          isPending={isDownloadingPdf}
          onClick={() => downloadPdf(filename)} />
      </div>
    </div>
  )
}

type QuestionsPanelProps = {
  guide: AppTypes.BenefitsGuideEntry
  isOwner: boolean
  focused: boolean
}

// The open questions as a checklist with an answer box each. Only the owner can answer and build;
// everyone else sees how many are left
const QuestionsPanel = ({ guide, isOwner, focused }: QuestionsPanelProps) => {
  // A draft with nothing missing still needs its Build button; a failed draft (no findings) can't be built
  const readyToBuild = guide.stage === "draft" && guide.status === "done"
  if(!isOwner || (guide.questions.length === 0 && !readyToBuild)) return null

  // Open by default while it's waiting on answers, or when the chat just pointed at it
  const defaultOpen = focused || readyToBuild || isHeld(guide)

  return (
    <details open={defaultOpen || undefined} className="rounded-box border border-base-300">
      <summary className="cursor-pointer px-3 py-2 text-sm font-semibold">
        Questions
        <span className="ml-2 font-normal text-base-content/60">{guide.open_questions} of {guide.questions.length} open</span>
      </summary>
      <QuestionsForm guide={guide} />
    </details>
  )
}

const QuestionsForm = ({ guide }: { guide: AppTypes.BenefitsGuideEntry }) => {
  const answers = useGuideAnswers(guide)
  const running = guide.status === "running"
  const locked = running || answers.isPending
  // The backend won't build with anything unanswered; "Leave it out" counts as an answer
  const unanswered = guide.questions.filter((q) => !answers.valueOf(q.id).trim()).length

  return (
    <div className="flex flex-col gap-5 border-t border-base-300 px-3 py-3">
      <NothingOpenMsg visible={guide.questions.length === 0} />
      {groupByTopic(guide.questions).map(([topic, questions]) => (
        <fieldset key={topic} className="flex flex-col gap-4">
          <legend className="mb-1 text-xs font-semibold tracking-wide text-primary uppercase">{topic}</legend>
          {questions.map((question) => (
            <QuestionItem
              key={question.id}
              question={question}
              value={answers.valueOf(question.id)}
              disabled={locked}
              onChange={(value) => answers.setAnswer(question.id, value)}
              onLeaveOut={() => answers.setAnswer(question.id, LEAVE_IT_OUT)} />
          ))}
        </fieldset>
      ))}

      {answers.error && <span className="text-sm text-error">{answers.error.message}</span>}

      <div className="flex flex-col items-center gap-2 sm:flex-row sm:justify-end">
        <UnsavedMsg count={answers.changedCount} />
        <UnansweredMsg count={unanswered} />
        <button
          type="button"
          disabled={locked || answers.changedCount === 0}
          onClick={answers.save}
          title="Save these answers without building"
          className="btn btn-ghost btn-sm hover:bg-secondary hover:text-white">
            {answers.isSaving ? "Saving…" : "Save answers"}
        </button>
        <button
          type="button"
          disabled={locked || unanswered > 0}
          onClick={answers.build}
          title={buildTitle(guide, unanswered)}
          className="btn btn-accent btn-sm">
            {answers.isBuilding ? "Starting…" : guide.files ? "Rebuild" : "Build"}
        </button>
      </div>
    </div>
  )
}

const NothingOpenMsg = ({ visible }: { visible: boolean }) => {
  if(!visible) return null

  return (
    <p className="text-sm text-base-content/70">The draft found nothing missing. Press Build to write the guide and overview.</p>
  )
}

const buildTitle = (guide: AppTypes.BenefitsGuideEntry, unanswered: number) => {
  if(guide.status === "running") return "Wait for the current run to finish"
  if(unanswered > 0) return `Answer all ${ guide.questions.length } questions to build — "Leave it out" is fine`
  return "Build the guide and the 2-page overview"
}

const UnansweredMsg = ({ count }: { count: number }) => {
  if(count === 0) return null

  return (
    <span className="text-xs text-accent sm:mr-auto">
      {count} {count === 1 ? "question still needs" : "questions still need"} an answer to build — "Leave it out" is fine
    </span>
  )
}

const UnsavedMsg = ({ count }: { count: number }) => {
  if(count === 0) return null

  return (
    <span className="text-xs text-base-content/60 italic sm:mr-auto">
      {count} unsaved {count === 1 ? "answer" : "answers"}
    </span>
  )
}

type QuestionItemProps = {
  question: AppTypes.BenefitsGuideQuestion
  value: string
  disabled: boolean
  onChange: (value: string) => void
  onLeaveOut: () => void
}

// The tick follows what's in the box, saved or not, so it matches what Build is waiting on
const QuestionItem = ({ question, value, disabled, onChange, onLeaveOut }: QuestionItemProps) => {
  const answered = !!value.trim()
  const inputId = `benefits-q-${ question.id }`

  return (
    <div className="flex gap-2">
      <span
        aria-label={answered ? "Answered" : "Open"}
        className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-sm border text-[10px] ${ answered ? "border-success bg-success text-success-content" : "border-base-content/30" }`}>
          {answered ? "✓" : ""}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-start gap-2">
          <label htmlFor={inputId} className="max-w-prose flex-1 text-sm leading-snug">{question.question}</label>
          <LeaveOutButton
            visible={!answered}
            disabled={disabled}
            onClick={onLeaveOut} />
        </div>
        <textarea
          id={inputId}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          rows={2}
          placeholder="Your answer, or “leave it out”"
          className="textarea textarea-bordered textarea-sm field-sizing-content min-h-14 w-full text-sm placeholder:italic" />
      </div>
    </div>
  )
}

// One click to answer "Leave it out": the build then drops that detail from the guide
const LeaveOutButton = ({ visible, disabled, onClick }: { visible: boolean, disabled: boolean, onClick: () => void }) => {
  if(!visible) return null

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      title="The guide will leave this detail out"
      className="btn btn-ghost btn-xs shrink-0 hover:bg-secondary hover:text-white">
        Leave it out
    </button>
  )
}

// The page's preview modal. The list starts on the viewer's own documents, so a link to a
// colleague's is looked up among everyone's
export const DocumentPreview = ({ manifest }: { manifest: AppTypes.BenefitsGuideManifest }) => {
  const documents = previewDocuments(manifest.groups)
  const everyone = useBenefitsGuideManifest("all", useNeedsLookup(documents))

  return (
    <Preview
      documents={documents}
      everyone={{
        documents: previewDocuments(everyone.data?.groups ?? []),
        isSearching: everyone.isPending || everyone.isFetching,
        isError: everyone.isError,
      }}
      getFile={AppActions.getBenefitsGuideFileBlob} />
  )
}

const PreviewButton = ({ onClick }: { onClick: () => void }) => (
  <button type="button" onClick={onClick} className="btn btn-ghost btn-sm hover:bg-secondary hover:text-white">
    Preview
  </button>
)

const CreatedAt = ({ guide }: { guide: AppTypes.BenefitsGuideEntry }) => {
  if(isToday(guide.generated_at)) return (
    <span title={formatTimestamp(guide.generated_at)} className="badge badge-success dark:badge-outline badge-sm cursor-default rounded-sm not-italic">
      Created Today
    </span>
  )

  return (
    <div>Created {formatTimestamp(guide.generated_at)}</div>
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

  const idleTitle = running ? "Cancel and delete this benefits guide" : "Delete this benefits guide"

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
      Drop the carrier documents (and last year's guide, contributions and logo if you have them), fill in what you know,
      then press Draft. I'll list what's missing; answer below or here, then Build.
    </p>
  )
}

const ChatMsgs = ({ messages }: { messages: AppTypes.BenefitsGuideChatMessage[] }) => (
  <>
    {messages.map((message, i) => (
      <ChatMsg
        key={i}
        message={message} />
    ))}
  </>
)

const ChatMsg = ({ message }: { message: AppTypes.BenefitsGuideChatMessage }) => {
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
