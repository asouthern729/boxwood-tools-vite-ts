import { useId, useState } from "react"
import { usePacketDetails, useTrackOpenPacket, useHandleConfirmButton } from "./hooks"
import { SCENARIOS, ADDRESS_LINES, NEW_CARRIER, emptyCarrier, emptyPolicy, carrierLabel, movePolicy, badDate, termBackwards, tidyDate, todayDate } from "./utils"

// Types
import type * as AppTypes from "@context/App/types"
import type { PacketDetails } from "./hooks"

type DetailsFormProps = {
  packet: AppTypes.AorPacketEntry
  server: AppTypes.AorPacketDetails
  // Bumped each time the chat points at this packet; null when it's pointing elsewhere
  focusN: number | null
}

// What the files said, for staff to correct before anything is built. Only the owner gets it
function DetailsForm({ packet, server, focusN }: DetailsFormProps) {
  const form = usePacketDetails(packet, server)
  const { details, change } = form

  // Starts open while it's waiting on a review, and opens when the chat points at it. Held in state so it
  // never closes under someone who's typing
  const [open, setOpen] = useState(focusN !== null || packet.stage === "draft" || packet.needs_rebuild || form.dirty)
  const [lastFocusN, setLastFocusN] = useState(focusN)
  if(focusN !== lastFocusN) {
    setLastFocusN(focusN)
    if(focusN !== null) setOpen(true)
  }
  useTrackOpenPacket(packet.id, open)

  return (
    <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)} className="rounded-box border border-base-300">
      <summary className="cursor-pointer px-3 py-2 text-sm font-semibold">
        Review details
        <span className="ml-2 font-normal text-base-content/60">The client signs these, so check every number and date</span>
      </summary>
      <div className="flex flex-col gap-4 border-t border-base-300 px-3 py-3">
        <ConflictMsg form={form} />
        <fieldset disabled={form.isPending || packet.status === "running"} className="flex min-w-0 flex-col gap-5">
          <ScenarioPicker
            value={details.scenario}
            onChange={(scenario) => change((prev) => ({ ...prev, scenario }))} />
          <Dates
            details={details}
            change={change} />
          <ClientFields
            client={details.client}
            onChange={(changes) => change((prev) => ({ ...prev, client: { ...prev.client, ...changes } }))} />
          <Carriers
            details={details}
            change={change} />
        </fieldset>
        <FormActions
          packet={packet}
          form={form} />
      </div>
    </details>
  )
}

export default DetailsForm

const ConflictMsg = ({ form }: { form: PacketDetails }) => {
  if(!form.conflict) return null

  return (
    <div role="alert" className="alert alert-warning alert-soft items-start text-sm text-base-content">
      <span aria-hidden className="font-bold text-error">!</span>
      <div className="flex flex-col gap-2">
        <span>This packet was changed somewhere else (the chat or another tab) while you were editing:</span>
        <ul className="ml-4 list-disc">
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

type Change = PacketDetails["change"]

const legendClass = "mb-2 text-xs font-semibold tracking-wide text-primary uppercase"

const ScenarioPicker = ({ value, onChange }: { value: AppTypes.AorPacketScenario | null, onChange: (value: AppTypes.AorPacketScenario) => void }) => {
  const name = useId()

  return (
    <fieldset>
      <legend className={legendClass}>What kind of change is this?</legend>
      <div className="flex flex-col gap-1.5">
        {SCENARIOS.map((scenario) => (
          <label key={scenario.value} className="flex cursor-pointer items-start gap-2 text-sm">
            <input
              type="radio"
              name={name}
              checked={value === scenario.value}
              onChange={() => onChange(scenario.value)}
              className="radio radio-sm" />
            <span><span className="font-medium">{scenario.label}:</span> {scenario.hint}</span>
          </label>
        ))}
      </div>
      <RequiredMsg visible={!value} text="Choose one to build" />
    </fieldset>
  )
}

const RequiredMsg = ({ visible, text = "Needed to build" }: { visible: boolean, text?: string }) => {
  if(!visible) return null

  return (
    <span className="text-xs font-medium text-base-content/80">{text}</span>
  )
}

const Dates = ({ details, change }: { details: AppTypes.AorPacketDetails, change: Change }) => (
  <fieldset>
    <legend className={legendClass}>Dates</legend>
    <div className="grid items-start gap-3 sm:grid-cols-2">
      <div className="flex items-start gap-1.5">
        <DateField
          required
          label="Date on the documents"
          value={details.date}
          onChange={(date) => change((prev) => ({ ...prev, date }))} />
        <button
          type="button"
          onClick={() => change((prev) => ({ ...prev, date: todayDate() }))}
          className="btn btn-ghost btn-sm mt-5">
            Today
        </button>
      </div>
      <DateField
        required
        label="Effective date of the change"
        value={details.effective_date}
        onChange={(effective_date) => change((prev) => ({ ...prev, effective_date }))} />
    </div>
  </fieldset>
)

type FieldProps = {
  label: string
  value: string
  onChange: (value: string) => void
  onBlur?: () => void
  required?: boolean
  error?: string | false
  help?: string
  placeholder?: string
  className?: string
}

const Field = ({ label, value, onChange, onBlur, required = false, error, help, placeholder, className = "" }: FieldProps) => {
  const id = useId()
  const missing = required && !value.trim()

  return (
    <div className={`flex min-w-0 flex-1 flex-col gap-1 ${ className }`}>
      <label htmlFor={id} className="text-xs font-medium text-base-content/70">{label}</label>
      <input
        id={id}
        type="text"
        autoComplete="off"
        value={value}
        aria-invalid={missing || !!error || undefined}
        aria-describedby={`${ id }-note`}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        placeholder={placeholder}
        className={`input input-bordered input-sm w-full placeholder:italic ${ missing || error ? "border-2 border-warning" : "" }`} />
      <div id={`${ id }-note`} className="flex flex-col">
        <RequiredMsg visible={missing} />
        {error && <span className="text-xs font-medium text-error">{error}</span>}
        {help && <span className="text-xs text-base-content/60">{help}</span>}
      </div>
    </div>
  )
}

// A text box, not a date picker: a picker shows nothing for a date it can't read ("13/01/2027"), and that's
// exactly the one staff need to see
const DateField = ({ value, onChange, error, ...props }: Omit<FieldProps, "placeholder" | "onBlur">) => {
  const tidy = () => {
    const tidied = tidyDate(value)
    if(tidied !== value) onChange(tidied)
  }

  return (
    <Field
      {...props}
      value={value}
      onChange={onChange}
      onBlur={tidy}
      error={badDate(value) ? "Use a real date as MM/DD/YYYY" : error}
      placeholder="MM/DD/YYYY" />
  )
}

type ClientFieldsProps = {
  client: AppTypes.AorPacketClient
  onChange: (changes: Partial<AppTypes.AorPacketClient>) => void
}

const ClientFields = ({ client, onChange }: ClientFieldsProps) => (
  <fieldset>
    <legend className={legendClass}>Client</legend>
    <div className="grid items-start gap-3 sm:grid-cols-6">
      <Field required label="Client name" value={client.name} onChange={(name) => onChange({ name })} className="sm:col-span-3" />
      <Field label="Street" value={client.street} onChange={(street) => onChange({ street })} className="sm:col-span-3" />
      <Field label="City" value={client.city} onChange={(city) => onChange({ city })} className="sm:col-span-3" />
      <Field label="State" value={client.state} onChange={(state) => onChange({ state })} />
      <Field label="ZIP" value={client.zip} onChange={(zip) => onChange({ zip })} className="sm:col-span-2" />
      <Field label="Who signs" value={client.signer} onChange={(signer) => onChange({ signer })} className="sm:col-span-3" />
      <Field label="Their title" value={client.title} onChange={(title) => onChange({ title })} className="sm:col-span-3" />
    </div>
  </fieldset>
)

const Carriers = ({ details, change }: { details: AppTypes.AorPacketDetails, change: Change }) => {
  const setCarriers = (update: (prev: AppTypes.AorPacketCarrier[]) => AppTypes.AorPacketCarrier[]) =>
    change((prev) => ({ ...prev, carriers: update(prev.carriers) }))

  return (
    <fieldset className="min-w-0">
      <legend className={legendClass}>Carriers and policies</legend>
      <div className="flex flex-col gap-3">
        {details.carriers.map((carrier, i) => (
          <CarrierCard
            key={i}
            index={i}
            carriers={details.carriers}
            clientName={details.client.name}
            onChange={(changes) => setCarriers((prev) => prev.map((c, j) => (j === i ? { ...c, ...changes } : c)))}
            onMove={(policyIndex, to) => setCarriers((prev) => movePolicy(prev, i, policyIndex, to))}
            onRemove={() => setCarriers((prev) => prev.filter((_, j) => j !== i))}
            carrier={carrier} />
        ))}
        <RequiredMsg visible={details.carriers.length === 0} text="Add at least one carrier to build" />
        <AddButton
          label="+ Add carrier"
          onClick={() => setCarriers((prev) => [...prev, emptyCarrier([emptyPolicy(details.client.name)])])} />
      </div>
    </fieldset>
  )
}

type CarrierCardProps = {
  carrier: AppTypes.AorPacketCarrier
  index: number
  carriers: AppTypes.AorPacketCarrier[]
  clientName: string
  onChange: (changes: Partial<AppTypes.AorPacketCarrier>) => void
  onMove: (policyIndex: number, to: number | typeof NEW_CARRIER) => void
  onRemove: () => void
}

const CarrierCard = ({ carrier, index, carriers, clientName, onChange, onMove, onRemove }: CarrierCardProps) => {
  const label = carrierLabel(carrier, index)
  const setPolicy = (i: number, changes: Partial<AppTypes.AorPacketPolicy>) =>
    onChange({ policies: carrier.policies.map((policy, j) => (j === i ? { ...policy, ...changes } : policy)) })

  return (
    <div role="group" aria-label={label} className="flex flex-col gap-3 rounded-box border border-base-300 bg-base-200/40 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-sm font-semibold">{label}</span>
        <RemoveCarrierButton
          label={label}
          onConfirm={onRemove} />
      </div>
      <div className="grid items-start gap-3 sm:grid-cols-2">
        <Field required label="Carrier name" value={carrier.name} onChange={(name) => onChange({ name })} />
        <Field label="Boxwood's agency code" value={carrier.agency_code} onChange={(agency_code) => onChange({ agency_code })} />
        <Field label="Current agency" value={carrier.current_agency} onChange={(current_agency) => onChange({ current_agency })} />
        <Field label="Current producer" value={carrier.current_producer} onChange={(current_producer) => onChange({ current_producer })} />
        <AddressFields
          address={carrier.address}
          onChange={(address) => onChange({ address })} />
        <Field
          label="Wholesaler"
          value={carrier.wholesaler}
          onChange={(wholesaler) => onChange({ wholesaler })}
          help="Only if this policy is placed through a wholesaler (RT Specialty, CRC). Makes a broker of record letter instead of an ACORD 36." />
      </div>
      <div className="flex flex-col gap-2">
        {carrier.policies.map((policy, i) => (
          <PolicyRow
            key={i}
            policy={policy}
            label={`${ label } policy ${ i + 1 }`}
            onChange={(changes) => setPolicy(i, changes)}
            onRemove={() => onChange({ policies: carrier.policies.filter((_, j) => j !== i) })}
            carriers={carriers}
            carrierIndex={index}
            onMove={(to) => onMove(i, to)} />
        ))}
        <RequiredMsg visible={carrier.policies.length === 0} text="No policies here. Add one, or remove this carrier." />
        <AddButton
          label="+ Add policy"
          onClick={() => onChange({ policies: [...carrier.policies, emptyPolicy(carrier.policies.at(-1)?.insured ?? clientName)] })} />
      </div>
    </div>
  )
}

const AddressFields = ({ address, onChange }: { address: string[], onChange: (address: string[]) => void }) => {
  const lines = Array.from({ length: ADDRESS_LINES }, (_, i) => address[i] ?? "")

  return (
    <div role="group" aria-label="Carrier address" className="flex flex-col gap-1">
      <span className="text-xs font-medium text-base-content/70">Carrier address</span>
      {lines.map((line, i) => (
        <input
          key={i}
          type="text"
          autoComplete="off"
          aria-label={`Carrier address line ${ i + 1 }`}
          value={line}
          onChange={(e) => onChange(lines.map((l, j) => (j === i ? e.target.value : l)))}
          className="input input-bordered input-sm w-full" />
      ))}
    </div>
  )
}

type PolicyRowProps = {
  policy: AppTypes.AorPacketPolicy
  label: string
  onChange: (changes: Partial<AppTypes.AorPacketPolicy>) => void
  onRemove: () => void
  carriers: AppTypes.AorPacketCarrier[]
  carrierIndex: number
  onMove: (to: number | typeof NEW_CARRIER) => void
}

const PolicyRow = ({ policy, label, onChange, onRemove, carriers, carrierIndex, onMove }: PolicyRowProps) => (
  <div role="group" aria-label={label} className="flex flex-col gap-2 rounded-box border border-base-300 bg-base-100 p-2">
    <div className="grid items-start gap-2 sm:grid-cols-2 lg:grid-cols-6">
      <Field label="Policy number" value={policy.number} onChange={(number) => onChange({ number })} className="lg:col-span-2" />
      <Field label="Line of business" value={policy.line} onChange={(line) => onChange({ line })} className="lg:col-span-2" />
      <DateField label="Effective" value={policy.eff} onChange={(eff) => onChange({ eff })} />
      <DateField label="Expires" value={policy.exp} onChange={(exp) => onChange({ exp })} error={termBackwards(policy) && "Expires before it starts"} />
      <Field label="Named insured" value={policy.insured} onChange={(insured) => onChange({ insured })} className="sm:col-span-2 lg:col-span-6" />
    </div>
    <div className="flex flex-wrap items-center justify-end gap-2">
      <select
        aria-label={`Move ${ label } to another carrier`}
        value=""
        onChange={(e) => onMove(e.target.value === NEW_CARRIER ? NEW_CARRIER : Number(e.target.value))}
        className="select select-bordered select-xs w-auto max-w-56">
          <option value="" disabled>Move to…</option>
          {carriers.map((carrier, i) => i !== carrierIndex && (
            <option key={i} value={i}>{carrierLabel(carrier, i)}</option>
          ))}
          <option value={NEW_CARRIER}>A new carrier</option>
      </select>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${ label }`}
        className="btn btn-ghost btn-xs hover:bg-error/20">
          Remove policy
      </button>
    </div>
  </div>
)

// Takes its policies with it, so it asks twice
const RemoveCarrierButton = ({ label, onConfirm }: { label: string, onConfirm: () => void }) => {
  const { armed, handleClick } = useHandleConfirmButton(onConfirm)

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={armed ? `Click again to remove ${ label } and its policies` : `Remove ${ label }`}
      className={`btn btn-xs ${ armed ? "btn-error" : "btn-ghost hover:bg-error/20" }`}>
        {armed ? "Click again to remove" : "Remove carrier"}
    </button>
  )
}

const AddButton = ({ label, onClick }: { label: string, onClick: () => void }) => (
  <button
    type="button"
    onClick={onClick}
    className="btn btn-ghost btn-xs self-start text-primary hover:bg-secondary hover:text-white">
      {label}
  </button>
)

const FormActions = ({ packet, form }: { packet: AppTypes.AorPacketEntry, form: PacketDetails }) => {
  const locked = form.isPending || form.conflict || packet.status === "running"

  return (
    <div className="flex flex-col gap-2">
      <IssueList issues={form.issues} />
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
          title="Save these details without building"
          className="btn btn-ghost btn-sm hover:bg-secondary hover:text-white">
            {form.isSaving ? "Saving…" : "Save"}
        </button>
        <button
          type="button"
          disabled={locked || form.issues.length > 0}
          onClick={form.build}
          title={form.issues.length > 0 ? "Fix the items listed first" : "Save these details and build the documents"}
          className="btn btn-accent btn-sm">
            {form.isBuilding ? "Building…" : packet.documents.length > 0 ? "Rebuild" : "Build"}
        </button>
      </div>
    </div>
  )
}

const IssueList = ({ issues }: { issues: string[] }) => {
  if(issues.length === 0) return null

  return (
    <div className="text-sm">
      <p className="font-medium">Before you can build</p>
      <ul className="ml-5 list-disc text-base-content/80">
        {issues.map((issue) => <li key={issue}>{issue}</li>)}
      </ul>
    </div>
  )
}
