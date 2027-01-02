import { documentId } from "@utils/hooks"
// Types
import type * as AppTypes from "@context/App/types"
import type { PreviewDocument } from "@components/team/utils/DocumentPreview/types"

export const AVAILABLE_MCP_TOOLS = [
  { name: "Customer Lookup", description: "Look up a customer by name or ID, including contacts, policies, and related records." },
  { name: "Upcoming Renewals", description: "Find active policies renewing soon, filterable by producer, CSR, or carrier." },
  { name: "Risk Profile", description: "Build the Pre-Renewal Risk Profile Word document (exposures — buildings, vehicles, drivers, payroll) for one account's upcoming renewal." },
  { name: "Employee Lookup", description: "Look up an employee (producer/CSR) by name or code to resolve their rep code." }
]

export const formatTimestamp = (dateStr: string) => {
  const date = new Date(dateStr)
  return date.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
}

export const previewDocuments = (groups: AppTypes.PreRenewalRiskProfileCsrGroup[]): PreviewDocument[] =>
  groups.flatMap((group) => group.summaries).map((summary) => ({
    id: documentId(summary),
    filename: summary.filename,
    title: summary.client_name,
    shareName: `${ summary.client_name } Pre-Renewal Risk Profile`,
  }))
