// Types
import type * as AppTypes from "@context/App/types"
import type { PreviewDocument } from "@components/team/utils/DocumentPreview/types"
import type { OrderingOption } from "@components/team/utils/Ordering"
import { UPLOAD_FILES } from "@components/team/utils/PdfDropZone/utils"
import { DOCUMENT_TYPE_LABELS } from "@components/commercial/containers/CoverageComparisonContainer/utils"

export const AVAILABLE_MCP_TOOLS = [
  { name: "Premium Audit", description: "Reads a carrier's finished premium audit and builds a Word document that explains the result to the client: estimated and audited exposures, the premium change for each line, and what changed and why." },
]

export const ACCEPTED_FILES = UPLOAD_FILES

export const AUDIT_ORDER_OPTIONS: OrderingOption[] = [
  { value: "newest", label: "Newest First" },
  { value: "oldest", label: "Oldest First" },
  { value: "client_name_asc", label: "Client Name (A–Z)" },
  { value: "client_name_desc", label: "Client Name (Z–A)" },
]

// The most the server takes
export const MAX_LINES = 12
export const MAX_CLASSES = 100
export const MAX_FEES = 40
export const MAX_BILLED = 15
export const MAX_TEXT = 300
export const MAX_NARRATIVE = 3000

export const BASES: AppTypes.PremiumAuditBasis[] = ["Payroll", "Subcontracted Cost", "Gross Sales", "Square Footage", "Per Unit", "Admissions", "Other"]

const MONEY_BASES: AppTypes.PremiumAuditBasis[] = ["Payroll", "Subcontracted Cost", "Gross Sales"]

// Square feet, units and admissions aren't dollars
export const isMoneyBasis = (basis: AppTypes.PremiumAuditBasis) => MONEY_BASES.includes(basis)

export const COMPARISONS: { value: AppTypes.PremiumAuditComparison, label: string, hint: string }[] = [
  { value: "estimated", label: "Estimated", hint: "the premium on the policy" },
  { value: "deposit", label: "Deposit", hint: "a deposit paid up front" },
  { value: "prior_audit", label: "Prior audit", hint: "this is a revised audit" },
]

// The headings the document uses for each comparison
export const figureLabels = (comparedWith: AppTypes.PremiumAuditComparison) => ({
  premium: { estimated: "Estimated", deposit: "Deposit", prior_audit: "Prior audited" }[comparedWith],
  exposure: comparedWith === "prior_audit" ? "Prior audited" : "Estimated",
  audited: comparedWith === "prior_audit" ? "Revised audited" : "Audited",
})

export const clientName = (audit: AppTypes.PremiumAuditEntry) => audit.client_name || "Untitled premium audit"

export const sortAudits = (audits: AppTypes.PremiumAuditEntry[], order: string) => {
  const sorted = [...audits]
  switch(order) {
    case "oldest": return sorted.sort((a, b) => a.generated_at.localeCompare(b.generated_at))
    case "client_name_asc": return sorted.sort((a, b) => clientName(a).localeCompare(clientName(b)))
    case "client_name_desc": return sorted.sort((a, b) => clientName(b).localeCompare(clientName(a)))
    default: return sorted.sort((a, b) => b.generated_at.localeCompare(a.generated_at))
  }
}

// Policy numbers only come back on the viewer's own audits, so a colleague's is found by client name
const matchesSearch = (audit: AppTypes.PremiumAuditEntry, needle: string) =>
  [clientName(audit), ...(audit.details?.lines ?? []).map((line) => line.policy_number)]
    .some((text) => text.toLowerCase().includes(needle))

// Drops groups with nothing to show; the server sends an empty one to someone with no audits yet
export const filterAudits = (groups: AppTypes.PremiumAuditGroup[], query: string) => {
  const needle = query.trim().toLowerCase()

  return groups
    .map((group) => ({ ...group, audits: group.audits.filter((audit) => matchesSearch(audit, needle)) }))
    .filter((group) => group.audits.length > 0)
}

export const hasRunningAudit = (manifest: AppTypes.PremiumAuditManifest | undefined) =>
  !!manifest?.groups.some((group) => group.audits.some((audit) => audit.status === "running"))

export const formatTimestamp = (dateStr: string) =>
  new Date(dateStr).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })

export const profileSummary = (profile: NonNullable<AppTypes.PremiumAuditAttachment["profile"]>) =>
  [profile.document_type && DOCUMENT_TYPE_LABELS[profile.document_type], profile.carrier, profile.policy_number, profile.policy_period].filter(Boolean).join(" · ")

// ---------- Numbers ----------

const MAX_AMOUNT = 1e12

// "$1,234.50" -> 1234.5; "(500)", "-500" and "500-" -> -500; blank -> null. NaN is text that isn't a number:
// it stays in the form as a problem to fix (numberIssues) rather than turning into a blank
export const parseNumber = (text: string): number | null => {
  const bare = text.replace(/[$,\s]/g, "").replace(/[−–]/g, "-")
  if(!bare) return null

  const match = /^(?:\((\d*\.?\d*)\)|(-?)(\d*\.?\d*)|(\d*\.?\d*)(-))$/.exec(bare)
  const digits = match?.[1] ?? match?.[3] ?? match?.[4] ?? ""
  if(!/\d/.test(digits)) return NaN

  const value = Number(digits)
  if(value > MAX_AMOUNT) return NaN
  return value !== 0 && (match?.[1] || match?.[2] || match?.[5]) ? -value : value
}

const known = (value: number | null) => (value === null || Number.isNaN(value) ? null : value)

// Money back to the client goes in parentheses, as it does in the document
export const formatNumber = (value: number | null, money: boolean) => {
  if(known(value) === null) return ""
  const cents = money && !Number.isInteger(value)
  const digits = Math.abs(value!).toLocaleString("en-US", { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: 2 })
  const shown = money ? `$${ digits }` : digits
  return value! < 0 ? `(${ shown })` : shown
}

export const changeLabel = (change: number) =>
  change > 0 ? `Additional ${ formatNumber(change, true) }` :
  change < 0 ? `Return ${ formatNumber(change, true) }` :
  "No change"

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)

export const premiumChange = (line: AppTypes.PremiumAuditLine) => {
  const before = known(line.estimated_premium)
  const audited = known(line.audited_premium)
  return before === null || audited === null ? null : audited - before
}

// null until every line has both premiums
export const netChange = (lines: AppTypes.PremiumAuditLine[]) => {
  const changes = lines.map(premiumChange)
  return changes.length === 0 || changes.includes(null) ? null : sum(changes as number[])
}

export const amountsTotal = (amounts: AppTypes.PremiumAuditAmount[]) => sum(amounts.map(({ amount }) => known(amount) ?? 0))

// Running sums while someone edits. The server's own checks (issues) decide what can be built; this allows the
// same few dollars of rounding it does, so the two agree
export const lineSums = (line: AppTypes.PremiumAuditLine) => {
  const premiums = line.classes.map((c) => known(c.audited_premium))
  const missing = premiums.filter((premium) => premium === null).length
  const parts = sum(premiums.map((premium) => premium ?? 0)) + amountsTotal(line.fees)
  const audited = known(line.audited_premium)
  const change = premiumChange(line)
  const printed = known(line.printed_change)
  const tolerance = Math.max(2, Math.ceil((line.classes.length + line.fees.length) / 2))

  return {
    byClass: missing < premiums.length,
    missing,
    parts,
    audited,
    apart: audited === null ? null : audited - parts,
    addsUp: audited !== null && Math.abs(audited - parts) <= tolerance,
    change,
    printed,
    matchesPrinted: change !== null && printed !== null && Math.abs(change - printed) <= 2,
  }
}

// ---------- Details ----------

export const emptyClass = (basis: AppTypes.PremiumAuditBasis = "Payroll"): AppTypes.PremiumAuditClass =>
  ({ code: "", description: "", location: "", basis, estimated: null, estimate_source: "not_shown", audited: null, audited_premium: null })

export const emptyAmount = (): AppTypes.PremiumAuditAmount => ({ description: "", amount: null })

export const emptyLine = (term: string): AppTypes.PremiumAuditLine => ({
  lob: "", carrier: "", policy_number: "", policy_period: term, term, workers_comp: false, compared_with: "estimated",
  estimated_premium: null, audited_premium: null, printed_change: null, classes: [emptyClass()], fees: [],
  fees_label: "Fees and Charges", fees_itemized: false, narrative: "",
})

const isBlankClass = (c: AppTypes.PremiumAuditClass) =>
  !c.code.trim() && !c.description.trim() && !c.location.trim() && c.estimated === null && c.audited === null && c.audited_premium === null

const isBlankAmount = ({ description, amount }: AppTypes.PremiumAuditAmount) => !description.trim() && amount === null

const trimValues = <T extends object>(record: T): T =>
  Object.fromEntries(Object.entries(record).map(([key, value]) => [key, typeof value === "string" ? value.trim() : value])) as T

// Why there's no estimate, or where it came from, never both
export const estimateSource = ({ estimated, estimate_source }: Pick<AppTypes.PremiumAuditClass, "estimated" | "estimate_source">): AppTypes.PremiumAuditEstimateSource =>
  estimated === null ?
    (estimate_source === "not_on_policy" ? "not_on_policy" : "not_shown") :
    (estimate_source === "calculated" ? "calculated" : "printed")

const cleanAmounts = (amounts: AppTypes.PremiumAuditAmount[]) => amounts.filter((amount) => !isBlankAmount(amount)).map(trimValues)

// What goes to the server: every value trimmed, rows nobody filled in dropped
export const cleanDetails = (details: AppTypes.PremiumAuditDetails): AppTypes.PremiumAuditDetails => ({
  ...trimValues(details),
  lines: details.lines.map((line) => ({
    ...trimValues(line),
    classes: line.classes.filter((c) => !isBlankClass(c)).map((c) => ({ ...trimValues(c), estimate_source: estimateSource(c) })),
    fees: cleanAmounts(line.fees),
  })),
  billed: cleanAmounts(details.billed),
})

export const sameDetails = (a: AppTypes.PremiumAuditDetails, b: AppTypes.PremiumAuditDetails) =>
  a === b || JSON.stringify(cleanDetails(a)) === JSON.stringify(cleanDetails(b))

// "Workers Compensation", or "Line 2" until it has a name
export const lineLabel = (line: AppTypes.PremiumAuditLine, i: number) => line.lob.trim() || `Line ${ i + 1 }`

export const classLabel = (c: AppTypes.PremiumAuditClass, i: number) =>
  [c.code, c.description].map((text) => text.trim()).filter(Boolean).join(" ") || `Class ${ i + 1 }`

const amountIssues = (amounts: AppTypes.PremiumAuditAmount[], where: string) =>
  amounts.flatMap((row, i) => {
    if(isBlankAmount(row)) return []
    const name = row.description.trim() || `row ${ i + 1 }`
    return known(row.amount) === null ? [`${ where }: enter an amount for ${ name }`] : []
  })

const badNumber = (record: object) => Object.values(record).some((value) => Number.isNaN(value))

// What can't even be saved: text where a number goes, or a charge with no amount. Everything else is the
// server's call, and comes back as issues once it's saved
export const numberIssues = (details: AppTypes.PremiumAuditDetails) => [
  ...details.lines.flatMap((line, i) => {
    const label = lineLabel(line, i)
    return [
      ...(badNumber(line) ? [`${ label }: fix the premium that isn't a number`] : []),
      ...line.classes.flatMap((c, j) => (badNumber(c) ? [`${ label }: fix the figure that isn't a number for ${ classLabel(c, j) }`] : [])),
      ...amountIssues(line.fees, `${ label }, charges`),
    ]
  }),
  ...amountIssues(details.billed, "Billed amounts"),
]

// ---------- Locations ----------

// "Loc. 001", "#3": a number the client can't place, which the server won't build with
export const isLocationNumber = (location: string) => /^(loc(ation)?s?\.?|bldg\.?|building|premises)?\s*(no\.?|#)?\s*\d+$/i.test(location.trim())

// Locations on more than one class, most used first, to fill in together
export const sharedLocations = (classes: AppTypes.PremiumAuditClass[]) => {
  const counts = new Map<string, number>()
  classes.forEach(({ location }) => {
    const key = location.trim()
    if(key) counts.set(key, (counts.get(key) ?? 0) + 1)
  })
  return [...counts].filter(([, count]) => count > 1).sort((a, b) => b[1] - a[1]).map(([location, count]) => ({ location, count }))
}

// ---------- What changed elsewhere ----------

const FIELD_LABELS: Record<string, string> = {
  client_name: "Client name", policy_term: "Policy term", financed: "Financed", lob: "Line of business", carrier: "Carrier",
  policy_number: "Policy number", policy_period: "Policy period", term: "Audited term", workers_comp: "Workers' compensation",
  compared_with: "Compared with", estimated_premium: "Premium before the audit", audited_premium: "Audited premium",
  printed_change: "Carrier's stated change", fees_label: "Heading for the charges", fees_itemized: "List each charge",
  narrative: "What changed and why", code: "Code", description: "Description", location: "Location", basis: "Basis",
  estimated: "Estimated exposure", estimate_source: "Where the estimate came from", audited: "Audited exposure", amount: "Amount",
}

const VALUE_LABELS: Record<string, string> = {
  estimated: "Estimated", deposit: "Deposit", prior_audit: "Prior audit", printed: "Printed", calculated: "Calculated",
  not_on_policy: "Not on the policy at the start", not_shown: "Not shown",
}

const LONG_TEXT = 60

const showValue = (key: string, value: unknown) => {
  if(typeof value === "boolean") return value ? "yes" : "no"
  if(typeof value === "number") return value.toLocaleString("en-US")
  const text = String(value ?? "")
  if(key === "compared_with" || key === "estimate_source") return VALUE_LABELS[text] ?? text
  return text.length > LONG_TEXT ? `${ text.slice(0, LONG_TEXT) }…` : text || "blank"
}

const fieldChanges = (where: string, before: object, after: object) =>
  Object.entries(after)
    .filter(([key, value]) => key in FIELD_LABELS && value !== before[key as keyof typeof before])
    .map(([key, value]) => key === "narrative" ?
      `${ where }${ FIELD_LABELS[key] } was rewritten` :
      `${ where }${ FIELD_LABELS[key] }: ${ showValue(key, before[key as keyof typeof before]) } → ${ showValue(key, value) }`)

// Rows matched by position
const rowChanges = <T extends object>(where: string, before: T[], after: T[], name: (row: T, i: number) => string) => [
  ...after.flatMap((row, i) => (before[i] ? fieldChanges(`${ where }${ name(before[i], i) }, `, before[i], row) : [`${ where }added ${ name(row, i) }`])),
  ...before.slice(after.length).map((row, i) => `${ where }removed ${ name(row, after.length + i) }`),
]

const amountName = (kind: string) => ({ description }: AppTypes.PremiumAuditAmount, i: number) => description.trim() || `${ kind } ${ i + 1 }`

// What someone else changed, in words: "Workers Compensation, 8810 Clerical, Audited exposure: 300,000 → 310,000"
export const detailChanges = (before: AppTypes.PremiumAuditDetails, after: AppTypes.PremiumAuditDetails) => [
  ...fieldChanges("", before, after),
  ...after.lines.flatMap((line, i) => {
    const old = before.lines[i]
    const label = lineLabel(line, i)
    if(!old) return [`Added ${ label }`]

    return [
      ...fieldChanges(`${ label }, `, old, line),
      ...rowChanges(`${ label }, `, old.classes, line.classes, classLabel),
      ...rowChanges(`${ label }, `, old.fees, line.fees, amountName("charge")),
    ]
  }),
  ...before.lines.slice(after.lines.length).map((line, i) => `Removed ${ lineLabel(line, after.lines.length + i) }`),
  ...rowChanges("Billed amounts, ", before.billed, after.billed, amountName("amount")),
]

// Keyed by the audit, since the filename changes with each rebuild
export const previewDocuments = (groups: AppTypes.PremiumAuditGroup[]): PreviewDocument[] =>
  groups.flatMap((group) => group.audits).flatMap((audit) => audit.document ? [{
    id: audit.id,
    filename: audit.document.filename,
    title: "Premium audit review",
    shareName: `${ clientName(audit) } Premium Audit Review`,
  }] : [])
