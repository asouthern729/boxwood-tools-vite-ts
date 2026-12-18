import { utils } from 'xlsx'

// Types
import type { WorkBook } from 'xlsx'

export const AVAILABLE_MCP_TOOLS = [
  { name: "Customer Lookup", description: "Look up a customer by name or ID, including contacts, policies, and related records." },
  { name: "Upcoming Renewals", description: "Find active policies renewing soon, filterable by producer, CSR, or carrier." },
  { name: "Renewal Premium Spreadsheet", description: "Build the Commercial Renewal Premium Spreadsheet for one account's upcoming renewal." },
  { name: "Employee Lookup", description: "Look up an employee (producer/CSR) by name or code to resolve their rep code." }
]

export const formatTimestamp = (dateStr: string) => {
  const date = new Date(dateStr)
  return date.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
}

export type PremiumSummaryRow = {
  coverage: string
  policyNumbers: string
  carrier: string
  current: number | null
  renewal: number | null
  percentChange: number | null
}

// renewal is null while any line still lacks its renewal premium: the row then shows
// "Renewals pending" rather than a partial sum that would understate the change.
export type PremiumTotals = {
  current: number | null
  renewal: number | null
  percentChange: number | null
}

export type PremiumSummaryTable = {
  rows: PremiumSummaryRow[]
  // null only when there are no lines; otherwise always present, as a placeholder until every
  // renewal is in (matches the CL Renewal Summary's Premium Summary page in boxwood-mcp-ts).
  totals: PremiumTotals | null
}

const numberOrNull = (v: unknown) => typeof v === "number" ? v : null

// The template's own Percent Change formula: blank when Current is blank/0 or Renewal is blank.
const percentChangeOf = (current: number | null, renewal: number | null) =>
  current !== null && current !== 0 && renewal !== null ?
    ((renewal - current) / current) * 100 :
    null

// Patrick's template (assets/templates/commercial-renewal-template.xlsx) is reused directly, so
// the "Coverage"/"TOTAL PREMIUM" markers and B/C/D/E column positions are stable across accounts —
// anchoring on that text rather than fixed row numbers survives minor template row shifts.
export const extractPremiumSummaryTable = (workbook: WorkBook): PremiumSummaryTable => {
  const sheet = workbook.Sheets[workbook.SheetNames[0]]
  if(!sheet?.["!ref"]) return { rows: [], totals: null }

  const range = utils.decode_range(sheet["!ref"])
  const cellAt = (r: number, col: string) => sheet[`${ col }${ r + 1 }`]?.v

  let headerRow = -1
  for(let r = range.s.r; r <= range.e.r; r++) {
    if(String(cellAt(r, "B") ?? "").trim().toLowerCase() === "coverage") {
      headerRow = r
      break
    }
  }
  if(headerRow === -1) return { rows: [], totals: null }

  const isTotalLabel = (r: number) => String(cellAt(r, "B") ?? "").trim().toLowerCase() === "total premium"

  const rows: PremiumSummaryRow[] = []
  for(let r = headerRow + 1; r <= range.e.r; r++) {
    const label = String(cellAt(r, "B") ?? "").trim()
    if(!label || isTotalLabel(r)) break

    const [coverage, policyNumbers] = label.split(/ {2,}/)
    const current = numberOrNull(cellAt(r, "C"))
    const renewal = numberOrNull(cellAt(r, "E"))
    const carrier = String(cellAt(r, "D") ?? "").trim()

    if(current === null && renewal === null && !policyNumbers) continue

    rows.push({ coverage: coverage ?? label, policyNumbers: policyNumbers ?? "", carrier, current, renewal, percentChange: percentChangeOf(current, renewal) })
  }

  // Its own scan: the blank spare rows between the lines and TOTAL PREMIUM end the loop above first.
  let totalRow = -1
  for(let r = headerRow + 1; r <= range.e.r && totalRow === -1; r++) {
    if(isTotalLabel(r)) totalRow = r
  }
  const workbookTotals = totalRow === -1 ? null : { current: numberOrNull(cellAt(totalRow, "C")), renewal: numberOrNull(cellAt(totalRow, "E")) }

  return { rows, totals: premiumTotals(rows, workbookTotals) }
}

// Prefers the workbook's own TOTAL PREMIUM values so the preview matches the file. Those cells are
// SUM formulas, and a workbook built by the MCP (ExcelJS) carries no calculated result for them
// until someone saves it in Excel — then this applies the same SUM to the same lines instead.
const premiumTotals = (rows: PremiumSummaryRow[], workbookTotals: { current: number | null; renewal: number | null } | null): PremiumTotals | null => {
  if(rows.length === 0) return null

  const sum = (values: (number | null)[]) => values.reduce<number>((total, v) => total + (v ?? 0), 0)

  // A line with Current $0 is a policy with no premium in AMS360, so its renewal is expected to be
  // $0 too: a blank Renewal there doesn't hold the total up (sum already counts it as 0). A blank
  // Current still does. The line's own cells are unchanged.
  const renewalPending = (row: PremiumSummaryRow) => row.renewal === null && row.current !== 0

  if(rows.some(renewalPending)) {
    const current = rows.every(row => row.current !== null) ? workbookTotals?.current ?? sum(rows.map(row => row.current)) : null
    return { current, renewal: null, percentChange: null }
  }

  const current = workbookTotals?.current ?? sum(rows.map(row => row.current))
  const renewal = workbookTotals?.renewal ?? sum(rows.map(row => row.renewal))

  return { current, renewal, percentChange: percentChangeOf(current, renewal) }
}

export const formatCurrency = (n: number) =>
  n.toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 })

export const formatPercentChange = (n: number) =>
  `${ n > 0 ? "+" : "" }${ n.toFixed(1) }%`
