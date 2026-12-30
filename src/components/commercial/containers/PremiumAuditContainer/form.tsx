import { useId, useState } from "react"
import { useAuditForm, useTrackOpenAudit, useHandleConfirmButton, useNumberInput } from "./hooks"
import {
  BASES, COMPARISONS, MAX_BILLED, MAX_CLASSES, MAX_FEES, MAX_LINES, MAX_NARRATIVE, MAX_TEXT, amountsTotal, changeLabel, classLabel, emptyAmount,
  emptyClass, emptyLine, estimateSource, figureLabels, formatNumber, isLocationNumber, isMoneyBasis, lineLabel, lineSums, netChange, sharedLocations,
} from "./utils"

// Types
import type * as AppTypes from "@context/App/types"
import type { AuditForm } from "./hooks"

type DetailsFormProps = {
  audit: AppTypes.PremiumAuditEntry
  server: AppTypes.PremiumAuditDetails
  // Bumped each time the chat points at this audit; null when it's pointing elsewhere
  focusN: number | null
}

// What the audit said, for staff to correct before anything is built. Only the owner gets it
function DetailsForm({ audit, server, focusN }: DetailsFormProps) {
  const form = useAuditForm(audit, server)
  const { details, change } = form

  // Starts open while it's waiting on a review, and opens when the chat points at it. Held in state so it
  // never closes under someone who's typing
  const [open, setOpen] = useState(focusN !== null || audit.stage === "draft" || audit.needs_rebuild || form.dirty)
  const [lastFocusN, setLastFocusN] = useState(focusN)
  if(focusN !== lastFocusN) {
    setLastFocusN(focusN)
    if(focusN !== null) setOpen(true)
  }
  useTrackOpenAudit(audit.id, open)

  return (
    <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)} className="rounded-box border border-base-300">
      <summary className="cursor-pointer px-3 py-2 text-sm font-semibold">
        Review figures
        <span className="ml-2 font-normal text-base-content/60">The client will check these, so compare each one with the carrier's statement</span>
      </summary>
      <div className="flex flex-col gap-4 border-t border-base-300 px-3 py-3">
        <ConflictMsg form={form} />
        <fieldset disabled={form.isPending || audit.status === "running"} className="flex min-w-0 flex-col gap-5">
          <ClientFields
            details={details}
            change={change} />
          <Lines form={form} />
          <Billed
            billed={details.billed}
            onChange={(billed) => change(() => ({ billed }))} />
        </fieldset>
        <FormActions
          audit={audit}
          form={form} />
      </div>
    </details>
  )
}

export default DetailsForm

const ConflictMsg = ({ form }: { form: AuditForm }) => {
  if(!form.conflict) return null

  return (
    <div role="alert" className="alert alert-warning alert-soft items-start text-sm text-base-content">
      <span aria-hidden className="font-bold text-error">!</span>
      <div className="flex min-w-0 flex-col gap-2">
        <span>This audit was changed somewhere else (the chat or another tab) while you were editing:</span>
        <ul className="ml-4 max-h-48 list-disc overflow-y-auto">
          {form.changedElsewhere.map((text, i) => <li key={i}>{text}</li>)}
        </ul>
        <span>Keeping your version undoes these when you save, unless you enter them here first.</span>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={form.discard} className="btn btn-neutral btn-xs">Use the latest version</button>
          <button type="button" onClick={form.keepMine} className="btn btn-ghost btn-xs">Keep my version</button>
        </div>
      </div>
    </div>
  )
}

const legendClass = "mb-2 text-xs font-semibold tracking-wide text-primary uppercase"
const labelClass = "text-xs font-medium text-base-content/70"

// ---------- Inputs ----------

type FieldProps = {
  label: string
  value: string
  onChange: (value: string) => void
  help?: string
  className?: string
}

const Field = ({ label, value, onChange, help, className = "" }: FieldProps) => {
  const id = useId()

  return (
    <div className={`flex min-w-0 flex-col gap-1 ${ className }`}>
      <label htmlFor={id} className={labelClass}>{label}</label>
      <input
        id={id}
        type="text"
        autoComplete="off"
        maxLength={MAX_TEXT}
        value={value}
        aria-describedby={help ? `${ id }-help` : undefined}
        onChange={(e) => onChange(e.target.value)}
        className="input input-bordered input-sm w-full" />
      {help && <span id={`${ id }-help`} className="text-xs text-base-content/60">{help}</span>}
    </div>
  )
}

type NumberInputProps = {
  id?: string
  label?: string
  value: number | null
  onChange: (value: number | null) => void
  money: boolean
  size?: "xs" | "sm"
}

const NumberInput = ({ id, label, value, onChange, money, size = "xs" }: NumberInputProps) => {
  const { text, type, blur, focus, invalid } = useNumberInput(value, onChange, money)

  return (
    <>
      <input
        id={id}
        type="text"
        inputMode="text"
        autoComplete="off"
        aria-label={label}
        aria-invalid={invalid || undefined}
        value={text}
        onChange={(e) => type(e.target.value)}
        onFocus={focus}
        onBlur={blur}
        className={`input input-bordered w-full text-right tabular-nums ${ size === "sm" ? "input-sm" : "input-xs" } ${ invalid ? "border-2 border-error" : "" }`} />
      {invalid && <span className="text-xs font-medium text-error">Not a number</span>}
    </>
  )
}

type MoneyFieldProps = {
  label: string
  value: number | null
  onChange: (value: number | null) => void
  help?: string
}

const MoneyField = ({ label, value, onChange, help }: MoneyFieldProps) => {
  const id = useId()

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className={labelClass}>{label}</label>
      <NumberInput
        money
        id={id}
        size="sm"
        value={value}
        onChange={onChange} />
      {help && <span className="text-xs text-base-content/60">{help}</span>}
    </div>
  )
}

type CheckboxProps = {
  label: string
  hint?: string
  checked: boolean
  onChange: (checked: boolean) => void
}

const Checkbox = ({ label, hint, checked, onChange }: CheckboxProps) => (
  <label className="flex cursor-pointer items-start gap-2 text-sm">
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="checkbox checkbox-sm" />
    <span>
      {label}
      {hint && <span className="block text-xs text-base-content/60">{hint}</span>}
    </span>
  </label>
)

type ButtonProps = {
  label: string
  onClick: () => void
}

const AddButton = ({ label, onClick, disabled = false }: ButtonProps & { disabled?: boolean }) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    className="btn btn-ghost btn-xs self-start text-primary hover:bg-secondary hover:text-white">
      {label}
  </button>
)

const RemoveRowButton = ({ label, onClick }: ButtonProps) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    title={label}
    className="btn btn-ghost btn-xs btn-square hover:bg-error/20">
      ✕
  </button>
)

// ---------- Checks ----------

const messagesFor = (checks: AppTypes.PremiumAuditCheck[], line: number | null) =>
  checks.filter((check) => check.line === line).map((check) => check.message)

const Checks = ({ issues, warnings }: { issues: string[], warnings: string[] }) => {
  if(issues.length + warnings.length === 0) return null

  return (
    <div className="flex flex-col gap-2 text-sm">
      <CheckList
        title="Fix before building"
        messages={issues}
        className="border-error/50 bg-error/5" />
      <CheckList
        title="Worth checking"
        messages={warnings}
        className="border-warning bg-warning/5" />
    </div>
  )
}

const CheckList = ({ title, messages, className }: { title: string, messages: string[], className: string }) => {
  if(messages.length === 0) return null

  return (
    <div className={`rounded-box border px-3 py-2 ${ className }`}>
      <p className="font-medium">{title}</p>
      <ul className="ml-5 list-disc text-base-content/80">
        {messages.map((message, i) => <li key={i}>{message}</li>)}
      </ul>
    </div>
  )
}

// ---------- Client ----------

type ClientFieldsProps = {
  details: AppTypes.PremiumAuditDetails
  change: AuditForm["change"]
}

const ClientFields = ({ details, change }: ClientFieldsProps) => (
  <fieldset>
    <legend className={legendClass}>Client</legend>
    <div className="grid items-start gap-3 sm:grid-cols-2">
      <Field label="Client name" value={details.client_name} onChange={(client_name) => change(() => ({ client_name }))} />
      <Field label="Audited policy term" value={details.policy_term} onChange={(policy_term) => change(() => ({ policy_term }))} />
      <Checkbox
        label="The premium was financed"
        hint="The audit never says. Adds a note for the client about their finance company."
        checked={details.financed}
        onChange={(financed) => change(() => ({ financed }))} />
    </div>
  </fieldset>
)

// ---------- Lines of business ----------

const Lines = ({ form }: { form: AuditForm }) => {
  const { lines, policy_term } = form.details
  const net = netChange(lines)

  const setLine = (index: number, changes: Partial<AppTypes.PremiumAuditLine>) =>
    form.change((prev) => ({ lines: prev.lines.map((line, i) => (i === index ? { ...line, ...changes } : line)) }))

  return (
    <fieldset className="min-w-0">
      <legend className={legendClass}>Lines of business</legend>
      <div className="flex flex-col gap-3">
        {lines.map((line, i) => (
          <LineCard
            key={form.lineIds[i]}
            line={line}
            index={i}
            startOpen={lines.length === 1 || form.lineIds[i] < 0 || messagesFor(form.issues, form.lineIds[i]).length > 0}
            issues={messagesFor(form.issues, form.lineIds[i])}
            warnings={messagesFor(form.warnings, form.lineIds[i])}
            onChange={(changes) => setLine(i, changes)}
            onRemove={() => form.removeLine(i)} />
        ))}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <AddButton
            label="+ Add line of business"
            disabled={lines.length >= MAX_LINES}
            onClick={() => form.addLine(emptyLine(policy_term))} />
          {lines.length > 1 && net !== null && (
            <span className="text-sm font-semibold">All lines: {changeLabel(net)}</span>
          )}
        </div>
      </div>
    </fieldset>
  )
}

type LineCardProps = {
  line: AppTypes.PremiumAuditLine
  index: number
  startOpen: boolean
  issues: string[]
  warnings: string[]
  onChange: (changes: Partial<AppTypes.PremiumAuditLine>) => void
  onRemove: () => void
}

const LineCard = ({ line, index, startOpen, issues, warnings, onChange, onRemove }: LineCardProps) => {
  const [open, setOpen] = useState(startOpen)
  const label = lineLabel(line, index)
  const { change } = lineSums(line)

  return (
    <div role="group" aria-label={label} className="min-w-0 rounded-box border border-base-300 bg-base-200/40">
      <div className="flex items-center gap-2 p-3">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex min-w-0 flex-1 cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 text-left text-sm">
            <span aria-hidden className={`text-xs transition-transform ${ open ? "rotate-90" : "" }`}>▶</span>
            <span className="font-semibold">{label}</span>
            <span className="text-base-content/60">{line.carrier}</span>
            {change !== null && <span className="tabular-nums">{changeLabel(change)}</span>}
            {issues.length > 0 && <span className="badge badge-soft badge-error badge-sm rounded-sm">{issues.length} to fix</span>}
            {warnings.length > 0 && <span className="badge badge-soft badge-warning badge-sm rounded-sm">{warnings.length} to check</span>}
        </button>
        <RemoveLineButton
          label={label}
          onConfirm={onRemove} />
      </div>
      {open && (
        <LineFields
          line={line}
          label={label}
          issues={issues}
          warnings={warnings}
          onChange={onChange} />
      )}
    </div>
  )
}

type LineFieldsProps = Pick<LineCardProps, "line" | "issues" | "warnings" | "onChange"> & { label: string }

const LineFields = ({ line, label, issues, warnings, onChange }: LineFieldsProps) => {
  const labels = figureLabels(line.compared_with)

  return (
    <div className="flex min-w-0 flex-col gap-4 border-t border-base-300 p-3">
      <Checks
        issues={issues}
        warnings={warnings} />
      <div className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Line of business" value={line.lob} onChange={(lob) => onChange({ lob })} />
        <Field label="Carrier" value={line.carrier} onChange={(carrier) => onChange({ carrier })} />
        <Field label="Policy number" value={line.policy_number} onChange={(policy_number) => onChange({ policy_number })} />
        <Field label="Policy period" value={line.policy_period} onChange={(policy_period) => onChange({ policy_period })} />
        <Field label="Audited term" value={line.term} onChange={(term) => onChange({ term })} help="Differs from the policy period on a multi-year policy." />
        <Checkbox
          label="Workers' compensation"
          hint="Its charges print as one Workers Comp Fees total."
          checked={line.workers_comp}
          onChange={(workers_comp) => onChange({ workers_comp })} />
      </div>
      <ComparisonPicker
        value={line.compared_with}
        onChange={(compared_with) => onChange({ compared_with })} />
      <div className="grid items-start gap-3 sm:grid-cols-3">
        <MoneyField label={`${ labels.premium } premium`} value={line.estimated_premium} onChange={(estimated_premium) => onChange({ estimated_premium })} />
        <MoneyField label={`${ labels.audited } premium`} value={line.audited_premium} onChange={(audited_premium) => onChange({ audited_premium })} />
        <MoneyField
          label="Carrier's stated additional / (return) premium"
          value={line.printed_change}
          onChange={(printed_change) => onChange({ printed_change })}
          help="Only used as a check. Put a return in parentheses, or leave blank if it isn't printed." />
      </div>
      <Classes
        line={line}
        label={label}
        onChange={(classes) => onChange({ classes })} />
      <Charges
        line={line}
        label={label}
        onChange={onChange} />
      <Sums line={line} />
      <Narrative
        value={line.narrative}
        onChange={(narrative) => onChange({ narrative })} />
    </div>
  )
}

const ComparisonPicker = ({ value, onChange }: { value: AppTypes.PremiumAuditComparison, onChange: (value: AppTypes.PremiumAuditComparison) => void }) => {
  const name = useId()

  return (
    <fieldset>
      <legend className={`mb-1 ${ labelClass }`}>The audit is compared with</legend>
      <div className="flex flex-col gap-x-5 gap-y-1.5 sm:flex-row sm:flex-wrap">
        {COMPARISONS.map((comparison) => (
          <label key={comparison.value} className="flex cursor-pointer items-start gap-2 text-sm">
            <input
              type="radio"
              name={name}
              checked={value === comparison.value}
              onChange={() => onChange(comparison.value)}
              className="radio radio-sm" />
            <span><span className="font-medium">{comparison.label}:</span> {comparison.hint}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

// Takes its classes and charges with it, so it asks twice
const RemoveLineButton = ({ label, onConfirm }: { label: string, onConfirm: () => void }) => {
  const { armed, handleClick } = useHandleConfirmButton(onConfirm)

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={armed ? `Click again to remove ${ label } and its figures` : `Remove ${ label }`}
      className={`btn btn-xs ${ armed ? "btn-error" : "btn-ghost hover:bg-error/20" }`}>
        {armed ? "Click again to remove" : "Remove line"}
    </button>
  )
}

// ---------- Classes ----------

type ClassesProps = {
  line: AppTypes.PremiumAuditLine
  label: string
  onChange: (classes: AppTypes.PremiumAuditClass[]) => void
}

const Classes = ({ line, label, onChange }: ClassesProps) => {
  const { classes } = line
  const labels = figureLabels(line.compared_with)
  const [locationsShown, setLocationsShown] = useState(false)
  const showLocations = locationsShown || classes.some((c) => c.location)

  const setClass = (index: number, changes: Partial<AppTypes.PremiumAuditClass>) =>
    onChange(classes.map((c, i) => (i === index ? { ...c, ...changes } : c)))

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <span className="text-sm font-semibold">Classes</span>
      <LocationFiller
        classes={classes}
        onFill={(from, to) => onChange(classes.map((c) => (c.location.trim() === from ? { ...c, location: to } : c)))} />
      <div className="relative overflow-x-auto rounded-box border border-base-300 bg-base-100">
        <table aria-label={`${ label } classes`} className="w-full min-w-3xl table-fixed text-sm">
          <thead className="text-left text-xs text-base-content/70">
            <tr className="[&>th]:px-1.5 [&>th]:py-2 [&>th]:font-medium">
              <th className="w-20">Code</th>
              <th>{showLocations ? "Description and location" : "Description"}</th>
              <th className="w-40">Basis</th>
              <th className="w-32 text-right">{labels.exposure}</th>
              <th className="w-28 text-right">{labels.audited}</th>
              <th className="w-26 text-right">Class premium</th>
              <th className="w-9"><span className="sr-only">Remove</span></th>
            </tr>
          </thead>
          <tbody>
            {classes.map((c, i) => (
              <ClassRow
                key={i}
                row={c}
                label={classLabel(c, i)}
                labels={labels}
                showLocation={showLocations}
                onChange={(changes) => setClass(i, changes)}
                onRemove={() => onChange(classes.filter((_, j) => j !== i))} />
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-2">
        <AddButton
          label="+ Add class"
          disabled={classes.length >= MAX_CLASSES}
          onClick={() => onChange([...classes, emptyClass(classes.at(-1)?.basis)])} />
        {!showLocations && (
          <AddButton
            label="+ Add locations"
            onClick={() => setLocationsShown(true)} />
        )}
      </div>
    </div>
  )
}

type ClassRowProps = {
  row: AppTypes.PremiumAuditClass
  label: string
  labels: ReturnType<typeof figureLabels>
  showLocation: boolean
  onChange: (changes: Partial<AppTypes.PremiumAuditClass>) => void
  onRemove: () => void
}

const ClassRow = ({ row, label, labels, showLocation, onChange, onRemove }: ClassRowProps) => {
  const money = isMoneyBasis(row.basis)

  return (
    <tr className="border-t border-base-300 align-top [&>td]:px-1.5 [&>td]:py-1.5">
      <td>
        <TextInput label={`${ label } code`} value={row.code} onChange={(code) => onChange({ code })} />
      </td>
      <td>
        <TextInput label={`${ label } description`} value={row.description} onChange={(description) => onChange({ description })} />
        {showLocation && (
          <TextInput
            label={`${ label } location`}
            value={row.location}
            onChange={(location) => onChange({ location })}
            placeholder="Street address and town"
            invalid={isLocationNumber(row.location)}
            className="mt-1" />
        )}
      </td>
      <td>
        <select
          aria-label={`${ label } basis`}
          value={row.basis}
          onChange={(e) => onChange({ basis: e.target.value as AppTypes.PremiumAuditBasis })}
          className="select select-bordered select-xs w-full">
            {BASES.map((basis) => <option key={basis} value={basis}>{basis}</option>)}
        </select>
      </td>
      <td>
        <NumberInput
          label={`${ label } ${ labels.exposure.toLowerCase() } exposure`}
          value={row.estimated}
          onChange={(estimated) => onChange({ estimated, estimate_source: estimated === null ? "not_shown" : "printed" })}
          money={money} />
        <EstimateSource
          row={row}
          label={label}
          onChange={(estimate_source) => onChange({ estimate_source })} />
      </td>
      <td>
        <NumberInput label={`${ label } ${ labels.audited.toLowerCase() } exposure`} value={row.audited} onChange={(audited) => onChange({ audited })} money={money} />
      </td>
      <td>
        <NumberInput money label={`${ label } premium`} value={row.audited_premium} onChange={(audited_premium) => onChange({ audited_premium })} />
      </td>
      <td>
        <RemoveRowButton label={`Remove ${ label }`} onClick={onRemove} />
      </td>
    </tr>
  )
}

type TextInputProps = {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  invalid?: boolean
  className?: string
}

const TextInput = ({ label, value, onChange, placeholder, invalid = false, className = "" }: TextInputProps) => (
  <input
    type="text"
    autoComplete="off"
    maxLength={MAX_TEXT}
    aria-label={label}
    aria-invalid={invalid || undefined}
    title={value}
    value={value}
    onChange={(e) => onChange(e.target.value)}
    placeholder={placeholder}
    className={`input input-bordered input-xs w-full placeholder:italic ${ invalid ? "border-2 border-warning" : "" } ${ className }`} />
)

type EstimateSourceProps = {
  row: AppTypes.PremiumAuditClass
  label: string
  onChange: (source: AppTypes.PremiumAuditEstimateSource) => void
}

const EstimateSource = ({ row, label, onChange }: EstimateSourceProps) => {
  const source = estimateSource(row)

  if(source === "calculated") return (
    <span
      title="Worked out from the premium and rate. Type the declarations page's figure over it if you have one."
      className="block text-right text-xs text-base-content/60 italic">
        Calculated
    </span>
  )

  if(source === "printed") return null

  return (
    <select
      aria-label={`Why ${ label } has no estimate`}
      value={source}
      onChange={(e) => onChange(e.target.value as AppTypes.PremiumAuditEstimateSource)}
      className="select select-bordered select-xs mt-1 w-full">
        <option value="not_shown">Not shown</option>
        <option value="not_on_policy">Not on the policy at the start</option>
    </select>
  )
}

type LocationFillerProps = {
  classes: AppTypes.PremiumAuditClass[]
  onFill: (from: string, to: string) => void
}

// One address usually covers several classes, so it can be typed once
const LocationFiller = ({ classes, onFill }: LocationFillerProps) => {
  const shared = sharedLocations(classes)
  const [open, setOpen] = useState(() => shared.some(({ location }) => isLocationNumber(location)))
  if(shared.length === 0) return null

  return (
    <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)} className="rounded-box border border-base-300 bg-base-100 px-3 py-2">
      <summary className="cursor-pointer text-xs font-medium">Change a location everywhere it's used</summary>
      <ul className="mt-2 flex max-h-60 flex-col gap-2 overflow-y-auto">
        {shared.map(({ location, count }) => (
          <LocationRow
            key={location}
            location={location}
            count={count}
            onFill={(to) => onFill(location, to)} />
        ))}
      </ul>
    </details>
  )
}

type LocationRowProps = {
  location: string
  count: number
  onFill: (to: string) => void
}

const LocationRow = ({ location, count, onFill }: LocationRowProps) => {
  const [address, setAddress] = useState("")
  const fill = () => {
    if(address.trim()) onFill(address.trim())
  }

  return (
    <li className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
      <span title={location} className="truncate text-sm sm:w-56">{location}</span>
      <input
        type="text"
        autoComplete="off"
        maxLength={MAX_TEXT}
        aria-label={`New address for ${ location }`}
        value={address}
        onChange={(e) => setAddress(e.target.value)}
        onKeyDown={(e) => { if(e.key === "Enter") fill() }}
        placeholder="Street address and town"
        className="input input-bordered input-xs w-full min-w-0 placeholder:italic sm:flex-1" />
      <button
        type="button"
        disabled={!address.trim()}
        onClick={fill}
        className="btn btn-neutral btn-xs">
          Fill {count} classes
      </button>
    </li>
  )
}

// ---------- Charges and billed amounts ----------

type AmountRowsProps = {
  rows: AppTypes.PremiumAuditAmount[]
  // What one row is, e.g. "charge"
  name: string
  max: number
  onChange: (rows: AppTypes.PremiumAuditAmount[]) => void
}

const AmountRows = ({ rows, name, max, onChange }: AmountRowsProps) => {
  const setRow = (index: number, changes: Partial<AppTypes.PremiumAuditAmount>) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, ...changes } : row)))

  return (
    <div className="flex max-w-xl flex-col gap-1.5">
      {rows.map((row, i) => (
        <div key={i} className="flex items-start gap-1.5">
          <TextInput
            label={`${ name } ${ i + 1 } description`}
            value={row.description}
            onChange={(description) => setRow(i, { description })}
            placeholder="Description" />
          <div className="w-32 shrink-0">
            <NumberInput money label={`${ name } ${ i + 1 } amount`} value={row.amount} onChange={(amount) => setRow(i, { amount })} />
          </div>
          <RemoveRowButton
            label={`Remove ${ row.description.trim() || `${ name } ${ i + 1 }` }`}
            onClick={() => onChange(rows.filter((_, j) => j !== i))} />
        </div>
      ))}
      <div className="flex items-center justify-between gap-2 pr-9">
        <AddButton
          label={`+ Add ${ name }`}
          disabled={rows.length >= max}
          onClick={() => onChange([...rows, emptyAmount()])} />
        {rows.length > 1 && (
          <span className="text-xs font-semibold tabular-nums">Total {formatNumber(amountsTotal(rows), true)}</span>
        )}
      </div>
    </div>
  )
}

type ChargesProps = {
  line: AppTypes.PremiumAuditLine
  label: string
  onChange: (changes: Partial<AppTypes.PremiumAuditLine>) => void
}

const Charges = ({ line, label, onChange }: ChargesProps) => (
  <div role="group" aria-label={`${ label } charges`} className="flex flex-col gap-2">
    <div className="flex flex-col">
      <span className="text-sm font-semibold">Other charges</span>
      <span className="text-xs text-base-content/60">
        {line.workers_comp ?
          "Expense constant, terrorism, experience modification and so on. The client sees one Workers Comp Fees total, but each has to be here for the premium to add up." :
          "Premium that isn't for a class, such as terrorism or a minimum premium."}
      </span>
    </div>
    <AmountRows
      name="charge"
      max={MAX_FEES}
      rows={line.fees}
      onChange={(fees) => onChange({ fees })} />
    {!line.workers_comp && line.fees.length > 0 && (
      <div className="grid max-w-xl items-end gap-3 sm:grid-cols-2">
        <Field label="Heading for these in the document" value={line.fees_label} onChange={(fees_label) => onChange({ fees_label })} />
        <Checkbox
          label="List each charge"
          hint="Otherwise only the total shows."
          checked={line.fees_itemized}
          onChange={(fees_itemized) => onChange({ fees_itemized })} />
      </div>
    )}
  </div>
)

// Rare, so it stays closed until there's something in it
const Billed = ({ billed, onChange }: { billed: AppTypes.PremiumAuditAmount[], onChange: (billed: AppTypes.PremiumAuditAmount[]) => void }) => {
  const [open, setOpen] = useState(billed.length > 0)

  return (
    <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)} className="rounded-box border border-base-300 px-3 py-2">
      <summary className="cursor-pointer text-sm font-medium">
        Surplus lines invoice
        <span className="ml-2 text-xs font-normal text-base-content/60">Only for surplus lines: the premium, taxes and fees billed</span>
      </summary>
      <div className="mt-3">
        <AmountRows
          name="billed amount"
          max={MAX_BILLED}
          rows={billed}
          onChange={onChange} />
      </div>
    </details>
  )
}

// ---------- Running sums ----------

const Sums = ({ line }: { line: AppTypes.PremiumAuditLine }) => {
  const sums = lineSums(line)
  const labels = figureLabels(line.compared_with)

  return (
    <dl aria-live="polite" className="flex flex-col gap-1 rounded-box bg-base-200 px-3 py-2 text-sm tabular-nums">
      <SumRow label={line.fees.length > 0 ? "Classes and charges" : "Classes"}>
        <PartsSum sums={sums} audited={labels.audited} />
      </SumRow>
      <SumRow label={`${ labels.audited } minus ${ labels.premium.toLowerCase() }`}>
        <ChangeSum sums={sums} />
      </SumRow>
    </dl>
  )
}

const SumRow = ({ label, children }: { label: string, children: React.ReactNode }) => (
  <div className="flex flex-col gap-x-3 sm:flex-row">
    <dt className="text-base-content/70 sm:w-56">{label}</dt>
    <dd className="flex flex-wrap gap-x-3">{children}</dd>
  </div>
)

const Match = ({ ok, children }: { ok: boolean, children: React.ReactNode }) => (
  <span className={ok ? "text-success" : "font-medium text-error"}>{ok ? "✓" : "✕"} {children}</span>
)

type SumProps = { sums: ReturnType<typeof lineSums> }

const PartsSum = ({ sums, audited }: SumProps & { audited: string }) => {
  if(!sums.byClass) return <span className="text-base-content/70">No premium by class, so there's nothing to add up</span>

  return (
    <>
      <span className="font-medium">{formatNumber(sums.parts, true)}</span>
      {sums.missing > 0 ?
        <span className="text-base-content/70">{sums.missing} {sums.missing === 1 ? "class has" : "classes have"} no premium yet</span> :
        sums.apart !== null && (
          <Match ok={sums.addsUp}>
            {sums.addsUp ? `Matches the ${ audited.toLowerCase() } premium` : `${ formatNumber(Math.abs(sums.apart), true) } ${ sums.apart > 0 ? "less" : "more" } than the ${ audited.toLowerCase() } premium`}
          </Match>
        )}
    </>
  )
}

const ChangeSum = ({ sums }: SumProps) => {
  if(sums.change === null) return <span className="text-base-content/70">Needs both premiums</span>

  return (
    <>
      <span className="font-medium">{changeLabel(sums.change)}</span>
      {sums.printed !== null && (
        <Match ok={sums.matchesPrinted}>
          {sums.matchesPrinted ? "Matches the carrier" : `The carrier states ${ formatNumber(sums.printed, true) }`}
        </Match>
      )}
    </>
  )
}

const Narrative = ({ value, onChange }: { value: string, onChange: (value: string) => void }) => {
  const id = useId()

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-semibold">What Changed and Why</label>
      <textarea
        id={id}
        rows={5}
        maxLength={MAX_NARRATIVE}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={`${ id }-help`}
        className="textarea textarea-bordered w-full" />
      <span id={`${ id }-help`} className="flex justify-between gap-2 text-xs text-base-content/60">
        The client reads this as written.
        <span className="tabular-nums">{value.length.toLocaleString("en-US")} / {MAX_NARRATIVE.toLocaleString("en-US")}</span>
      </span>
    </div>
  )
}

// ---------- Save and build ----------

const FormActions = ({ audit, form }: { audit: AppTypes.PremiumAuditEntry, form: AuditForm }) => {
  const locked = form.isPending || form.conflict || audit.status === "running" || form.blockers.length > 0
  // The issues are for the saved figures, so unsaved edits may have fixed them; building saves and checks again
  const cantBuild = !form.dirty && form.issues.length > 0

  return (
    <div className="flex flex-col gap-3">
      <Checks
        issues={[...form.blockers, ...messagesFor(form.issues, null), ...lineCounts(form)]}
        warnings={messagesFor(form.warnings, null)} />
      {form.dirty && form.issues.length > 0 && (
        <p className="text-xs text-base-content/60">These were checked when the figures were last saved. Press Save to check them again.</p>
      )}
      {form.error && <span role="alert" className="text-sm text-error">{form.error.message}</span>}
      <div className="flex flex-col items-center gap-2 sm:flex-row sm:justify-end">
        {form.dirty && <span className="text-xs text-base-content/60 italic sm:mr-auto">Unsaved changes</span>}
        <button
          type="button"
          disabled={!form.dirty || form.isPending || form.conflict}
          onClick={form.discard}
          className="btn btn-ghost btn-sm">
            Discard changes
        </button>
        <button
          type="button"
          disabled={locked || !form.dirty}
          onClick={form.save}
          title="Save these figures and check them, without building"
          className="btn btn-ghost btn-sm hover:bg-secondary hover:text-white">
            {form.isSaving ? "Saving…" : "Save"}
        </button>
        <button
          type="button"
          disabled={locked || cantBuild}
          onClick={form.build}
          title={cantBuild ? "Fix the items listed first" : "Save these figures and build the document"}
          className="btn btn-accent btn-sm">
            {form.isBuilding ? "Building…" : audit.document ? "Rebuild" : "Build"}
        </button>
      </div>
    </div>
  )
}

// Points to the lines with something to fix; what's wrong is shown on each one
const lineCounts = (form: AuditForm) =>
  form.details.lines.flatMap((line, i) => {
    const count = messagesFor(form.issues, form.lineIds[i]).length
    return count > 0 ? [`${ lineLabel(line, i) }: ${ count } ${ count === 1 ? "item" : "items" } to fix, listed on that line above`] : []
  })
