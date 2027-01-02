import { documentId } from "@utils/hooks"
// Types
import type * as AppTypes from "@context/App/types"
import type { PreviewDocument } from "@components/team/utils/DocumentPreview/types"

export const AVAILABLE_MCP_TOOLS = [
  { name: "Customer Lookup", description: "Look up a customer by name or ID, including contacts, policies, and related records." },
  { name: "Upcoming Renewals", description: "Find active policies renewing soon, filterable by producer, CSR, or carrier." },
  { name: "PL Renewal Summary", description: "Build the Personal Insurance Portfolio Summary Word document (coverages and limits for every in-force personal policy on the account, no premiums)." },
  { name: "Employee Lookup", description: "Look up an employee (producer/CSR) by name or code to resolve their rep code." }
]

export const formatTimestamp = (dateStr: string) => {
  const date = new Date(dateStr)
  return date.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
}

export const previewDocuments = (groups: AppTypes.PersonalRenewalSummaryCsrGroup[]): PreviewDocument[] =>
  groups.flatMap((group) => group.summaries).map((summary) => ({
    id: documentId(summary),
    filename: summary.filename,
    title: summary.client_name,
    shareName: `${ summary.client_name } PL Renewal Summary`,
  }))
