// Types
import type * as AppTypes from "@context/App/types"
import type { PreviewDocument } from "@components/team/utils/DocumentPreview/types"
import type { OrderingOption } from "@components/team/utils/Ordering"
import { UPLOAD_FILES } from "@components/team/utils/PdfDropZone/utils"
import { DOCUMENT_TYPE_LABELS } from "@components/commercial/containers/CoverageComparisonContainer/utils"

export const AVAILABLE_MCP_TOOLS = [
  { name: "AOR Packet", description: "Reads another agency's policies, dec pages or quotes and builds the agent of record packet: an ACORD 36 per carrier, the client acknowledgment letter, and wholesaler or appointment letters when they apply." },
]

export const ACCEPTED_FILES = UPLOAD_FILES

export const PACKET_ORDER_OPTIONS: OrderingOption[] = [
  { value: "newest", label: "Newest First" },
  { value: "oldest", label: "Oldest First" },
  { value: "client_name_asc", label: "Client Name (A–Z)" },
  { value: "client_name_desc", label: "Client Name (Z–A)" },
]

export const SCENARIOS: { value: AppTypes.AorPacketScenario, label: string, hint: string }[] = [
  { value: "mid_term", label: "Mid-term", hint: "service now, stays with the carrier to renewal" },
  { value: "quote", label: "Quote", hint: "AOR on a quote before the renewal date" },
  { value: "renewal", label: "Renewal", hint: "take over at the renewal date" },
]

export const clientName = (packet: AppTypes.AorPacketEntry) => packet.client_name || "Untitled AOR packet"

export const sortPackets = (packets: AppTypes.AorPacketEntry[], order: string) => {
  const sorted = [...packets]
  switch(order) {
    case "oldest": return sorted.sort((a, b) => a.generated_at.localeCompare(b.generated_at))
    case "client_name_asc": return sorted.sort((a, b) => clientName(a).localeCompare(clientName(b)))
    case "client_name_desc": return sorted.sort((a, b) => clientName(b).localeCompare(clientName(a)))
    default: return sorted.sort((a, b) => b.generated_at.localeCompare(a.generated_at))
  }
}

// Policy numbers only come back on the viewer's own packets, so a colleague's is found by client name
const matchesSearch = (packet: AppTypes.AorPacketEntry, needle: string) =>
  [clientName(packet), ...(packet.details?.carriers ?? []).flatMap((carrier) => carrier.policies.map((policy) => policy.number))]
    .some((text) => text.toLowerCase().includes(needle))

// Drops groups with nothing to show; the server sends an empty one to someone with no packets yet
export const filterPackets = (groups: AppTypes.AorPacketGroup[], query: string) => {
  const needle = query.trim().toLowerCase()

  return groups
    .map((group) => ({ ...group, packets: group.packets.filter((p) => matchesSearch(p, needle)) }))
    .filter((group) => group.packets.length > 0)
}

export const hasRunningPacket = (manifest: AppTypes.AorPacketManifest | undefined) =>
  !!manifest?.groups.some((group) => group.packets.some((packet) => packet.status === "running"))

export const formatTimestamp = (dateStr: string) =>
  new Date(dateStr).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })

// e.g. "Issued policy · Erie · Q-123 · 1/1/27–1/1/28"
export const profileSummary = (profile: NonNullable<AppTypes.AorPacketAttachment["profile"]>) =>
  [profile.document_type && DOCUMENT_TYPE_LABELS[profile.document_type], profile.carrier, profile.policy_number, profile.policy_period].filter(Boolean).join(" · ")

export const ADDRESS_LINES = 3

export const emptyPolicy = (insured = ""): AppTypes.AorPacketPolicy => ({ insured, number: "", eff: "", exp: "", line: "" })

export const emptyCarrier = (policies: AppTypes.AorPacketPolicy[] = [emptyPolicy()]): AppTypes.AorPacketCarrier =>
  ({ name: "", address: [], agency_code: "", current_agency: "", current_producer: "", wholesaler: "", policies })

const trimValues = <T extends object>(record: T): T =>
  Object.fromEntries(Object.entries(record).map(([key, value]) => [key, typeof value === "string" ? value.trim() : value])) as T

// What goes to the server: every value trimmed, blank address lines dropped
export const cleanDetails = (details: AppTypes.AorPacketDetails): AppTypes.AorPacketDetails => ({
  ...trimValues(details),
  client: trimValues(details.client),
  carriers: details.carriers.map((carrier) => ({
    ...trimValues(carrier),
    address: carrier.address.map((line) => line.trim()).filter(Boolean),
    policies: carrier.policies.map(trimValues),
  })),
})

export const sameDetails = (a: AppTypes.AorPacketDetails, b: AppTypes.AorPacketDetails) =>
  a === b || JSON.stringify(cleanDetails(a)) === JSON.stringify(cleanDetails(b))

const FIELD_LABELS: Record<string, string> = {
  scenario: "Kind of change", date: "Date on the documents", effective_date: "Effective date", name: "Name", street: "Street",
  city: "City", state: "State", zip: "ZIP", signer: "Who signs", title: "Title", address: "Address", agency_code: "Agency code",
  current_agency: "Current agency", current_producer: "Current producer", wholesaler: "Wholesaler", insured: "Named insured",
  number: "Policy number", eff: "Effective", exp: "Expires", line: "Line of business",
}

const showValue = (value: unknown) => (Array.isArray(value) ? value.join(", ") : String(value ?? "")) || "blank"

const fieldChanges = (where: string, before: object, after: object) =>
  Object.entries(after)
    .filter(([key]) => key in FIELD_LABELS)
    .map(([key, value]) => ({ key, from: showValue(before[key as keyof typeof before]), to: showValue(value) }))
    .filter(({ from, to }) => from !== to)
    .map(({ key, from, to }) => `${ where }${ FIELD_LABELS[key] }: ${ from } → ${ to }`)

const policyLabel = (policy: AppTypes.AorPacketPolicy) => [policy.line, policy.number].filter(Boolean).join(" ") || "a policy"

// What someone else changed, in words, matched by position: "Erie, policy 1, Policy number: Q1 → Q2"
export const detailChanges = (before: AppTypes.AorPacketDetails, after: AppTypes.AorPacketDetails) => [
  ...fieldChanges("", before, after),
  ...fieldChanges("Client, ", before.client, after.client),
  ...after.carriers.flatMap((carrier, i) => {
    const old = before.carriers[i]
    const label = carrierLabel(carrier, i)
    if(!old) return [`Added carrier ${ label }`]

    return [
      ...fieldChanges(`${ label }, `, old, carrier),
      ...carrier.policies.flatMap((policy, j) => old.policies[j] ?
        fieldChanges(`${ label }, policy ${ j + 1 }, `, old.policies[j], policy) :
        [`${ label }: added ${ policyLabel(policy) }`]),
      ...old.policies.slice(carrier.policies.length).map((policy) => `${ label }: removed ${ policyLabel(policy) }`),
    ]
  }),
  ...before.carriers.slice(after.carriers.length).map((carrier, i) => `Removed carrier ${ carrierLabel(carrier, after.carriers.length + i) }`),
]

const toDate = (year: number, month: number, day: number) => {
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null
}

const parseDate = (value: string) => {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim())
  return match ? toDate(Number(match[3]), Number(match[1]), Number(match[2])) : null
}

const formatDate = (date: Date) =>
  `${ String(date.getMonth() + 1).padStart(2, "0") }/${ String(date.getDate()).padStart(2, "0") }/${ date.getFullYear() }`

export const todayDate = () => formatDate(new Date())

// "1/5/27", "1-5-2027" or "2027-01-05" -> "01/05/2027". Anything else is left exactly as typed, so a bad
// date stays on screen to be fixed
export const tidyDate = (value: string) => {
  const text = value.trim()
  const us = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(text)
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text)
  const date =
    us ? toDate(Number(us[3].length === 2 ? `20${ us[3] }` : us[3]), Number(us[1]), Number(us[2])) :
    iso ? toDate(Number(iso[1]), Number(iso[2]), Number(iso[3])) :
    null
  return date ? formatDate(date) : text
}

export const badDate = (value: string) => !!value.trim() && !parseDate(value)

export const termBackwards = (policy: AppTypes.AorPacketPolicy) => {
  const eff = parseDate(policy.eff)
  const exp = parseDate(policy.exp)
  return !!eff && !!exp && exp <= eff
}

const isBlankPolicy = ({ number, eff, exp, line }: AppTypes.AorPacketPolicy) =>
  [number, eff, exp, line].every((value) => !value.trim())

// "Erie", or "Carrier 2" until it has a name
export const carrierLabel = (carrier: AppTypes.AorPacketCarrier, i: number) => carrier.name.trim() || `Carrier ${ i + 1 }`

const carrierIssues = (carrier: AppTypes.AorPacketCarrier, i: number) => {
  const label = carrierLabel(carrier, i)
  return [
    !carrier.name.trim() ? `Name carrier ${ i + 1 }, or remove it` : null,
    carrier.policies.length === 0 ? `Add a policy to ${ label }, or remove the carrier` : null,
    carrier.policies.some(isBlankPolicy) ? `Fill in or remove the empty policy under ${ label }` : null,
    carrier.policies.some((policy) => badDate(policy.eff) || badDate(policy.exp)) ? `Fix the policy dates under ${ label }` : null,
    carrier.policies.some(termBackwards) ? `A policy under ${ label } expires before it starts` : null,
  ]
}

// Everything holding up a build, in form order. Stricter than the server, which needs only one complete
// carrier: a half-filled carrier would otherwise go out as a half-filled ACORD 36
export const buildIssues = (details: AppTypes.AorPacketDetails) => [
  !details.scenario ? "Choose what kind of change this is" : null,
  !details.date.trim() ? "Add the date for the documents" : badDate(details.date) ? "Fix the date for the documents" : null,
  !details.effective_date.trim() ? "Add the effective date" : badDate(details.effective_date) ? "Fix the effective date" : null,
  !details.client.name.trim() ? "Add the client's name" : null,
  details.carriers.length === 0 ? "Add a carrier" : null,
  ...details.carriers.flatMap(carrierIssues),
].filter((issue): issue is string => !!issue)

export const NEW_CARRIER = "new"

// Moves one policy to another carrier, or onto a new one when `to` is NEW_CARRIER
export const movePolicy = (carriers: AppTypes.AorPacketCarrier[], from: number, policyIndex: number, to: number | typeof NEW_CARRIER) => {
  const policy = carriers[from].policies[policyIndex]
  const moved = carriers.map((carrier, i) =>
    i === from ? { ...carrier, policies: carrier.policies.filter((_, j) => j !== policyIndex) } :
    i === to ? { ...carrier, policies: [...carrier.policies, policy] } :
    carrier)
  return to === NEW_CARRIER ? [...moved, emptyCarrier([policy])] : moved
}

export const documentTitle = (doc: AppTypes.AorPacketDocument) =>
  doc.carrier && !doc.label.includes(doc.carrier) ? `${ doc.label } — ${ doc.carrier }` : doc.label

// The filename without its build number (..._<packet>_<build>.docx), which changes with each rebuild
export const packetDocumentId = (doc: AppTypes.AorPacketDocument) => doc.filename.replace(/_\d+(?=\.\w+$)/, "")

// A letter is stored as Word; an ACORD 36 is a PDF to begin with
export const previewDocuments = (groups: AppTypes.AorPacketGroup[]): PreviewDocument[] =>
  groups.flatMap((group) => group.packets).flatMap((packet) => packet.documents.map((doc) => ({
    id: packetDocumentId(doc),
    filename: doc.filename,
    title: documentTitle(doc),
    shareName: `${ clientName(packet) } ${ documentTitle(doc) }`,
    format: doc.formats.includes("docx") ? "docx" : "pdf",
  })))
