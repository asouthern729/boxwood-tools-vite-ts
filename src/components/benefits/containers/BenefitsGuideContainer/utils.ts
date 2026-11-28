// Types
import type * as AppTypes from "@context/App/types"
import type { OrderingOption } from "@components/team/utils/Ordering"
import type { DropFileKind } from "@components/team/utils/PdfDropZone/utils"
import { UPLOAD_FILES } from "@components/team/utils/PdfDropZone/utils"
import { DOCUMENT_TYPE_LABELS } from "@components/commercial/containers/CoverageComparisonContainer/utils"

export const AVAILABLE_MCP_TOOLS = [
  { name: "Employee Benefits Guide", description: "Reads the carrier quotes, SBCs, rate sheets and last year's guide, asks what's missing, then builds a branded 25–40 page benefits guide and a 2-page employee overview in Word." },
]

export type ZoneConfig = {
  role: AppTypes.BenefitsGuideRole
  label: string
  hint: string
  accept: DropFileKind[]
  // Only one file; a new drop replaces the old one
  single?: boolean
  required?: boolean
}

export const ZONES: ZoneConfig[] = [
  { role: "carrier", label: "Carrier documents", hint: "Quotes, SBCs, plan summaries, rate sheets and renewal documents for every line", accept: UPLOAD_FILES, required: true },
  { role: "prior_guide", label: "Last year's guide (optional)", hint: "Used to write the \"What's changed\" callouts", accept: ["pdf", "docx"] },
  { role: "contributions", label: "Employer contributions (optional)", hint: "The employer's contribution sheet", accept: ["xlsx", "pdf"] },
  { role: "logo", label: "Employer logo (optional)", hint: "One PNG or JPEG for the cover", accept: ["image"], single: true },
]

export type IntakeField = {
  key: keyof AppTypes.BenefitsGuideIntake
  label: string
  placeholder?: string
  kind: "text" | "number" | "textarea" | "select"
  options?: { value: string, label: string }[]
  // Shown up front; the rest sit under "More details"
  primary?: boolean
}

export const INTAKE_FIELDS: IntakeField[] = [
  { key: "employer_name", label: "Employer name", placeholder: "Acme Manufacturing, LLC", kind: "text", primary: true },
  { key: "employer_short", label: "Short name", placeholder: "Acme", kind: "text", primary: true },
  { key: "plan_year", label: "Plan year", placeholder: "2027", kind: "text", primary: true },
  { key: "open_enrollment", label: "Open enrollment", placeholder: "Nov 3 – Nov 17, 2026", kind: "text", primary: true },
  { key: "effective_date", label: "Effective date", placeholder: "1/1/2027", kind: "text", primary: true },
  { key: "pay_basis", label: "Pay basis", kind: "select", primary: true, options: [
    { value: "", label: "Not set" },
    { value: "weekly", label: "Weekly" },
    { value: "biweekly", label: "Biweekly" },
    { value: "semimonthly", label: "Semimonthly" },
    { value: "monthly", label: "Monthly" },
  ] },
  { key: "hr_contact", label: "HR contact", placeholder: "Name, phone, email", kind: "text", primary: true },
  { key: "agency_contact", label: "Agency contact", placeholder: "Name, phone, email", kind: "text" },
  { key: "enrollment_system", label: "Enrollment system", placeholder: "e.g. Employee Navigator", kind: "text" },
  { key: "enrollment_url", label: "Enrollment URL", placeholder: "https://…", kind: "text" },
  { key: "company_id", label: "Company ID", kind: "text" },
  { key: "employee_count", label: "Employee count", kind: "number" },
  { key: "medicare_creditable", label: "Rx creditable for Medicare", kind: "select", options: [
    { value: "", label: "Not set" },
    { value: "yes", label: "Yes" },
    { value: "no", label: "No" },
    { value: "unknown", label: "Unknown" },
  ] },
  { key: "plan_admin", label: "Plan administrator", placeholder: "Name, phone, email", kind: "text" },
  { key: "ein", label: "EIN", placeholder: "12-3456789", kind: "text" },
  { key: "notes", label: "Notes", placeholder: "Anything the documents won't show: eligibility rules, waiting periods, value-adds the client wants called out…", kind: "textarea" },
]

// What the form holds: every value as typed, plus the notices toggle
export type IntakeDraft = Partial<Record<Exclude<keyof AppTypes.BenefitsGuideIntake, "include_notices">, string>> & { include_notices: boolean }

export const EMPTY_INTAKE: IntakeDraft = { include_notices: true }

// Drops blanks so anything left out becomes a question; the backend defaults include_notices to true
export const intakePayload = (draft: IntakeDraft): AppTypes.BenefitsGuideIntake => {
  const payload: Record<string, unknown> = {}

  Object.entries(draft).forEach(([key, value]) => {
    if(typeof value !== "string") return
    const trimmed = value.trim()
    if(!trimmed) return
    if(key === "employee_count") {
      const count = Number(trimmed)
      if(Number.isFinite(count) && count > 0) payload[key] = Math.round(count)
      return
    }
    payload[key] = trimmed
  })

  if(!draft.include_notices) payload.include_notices = false

  return payload as AppTypes.BenefitsGuideIntake
}

export const GUIDE_ORDER_OPTIONS: OrderingOption[] = [
  { value: "newest", label: "Newest First" },
  { value: "oldest", label: "Oldest First" },
  { value: "client_name_asc", label: "Employer (A–Z)" },
  { value: "client_name_desc", label: "Employer (Z–A)" },
]

export const clientName = (guide: AppTypes.BenefitsGuideEntry) => guide.client_name || "Untitled guide"

export const sortGuides = (guides: AppTypes.BenefitsGuideEntry[], order: string) => {
  const sorted = [...guides]
  switch(order) {
    case "oldest": return sorted.sort((a, b) => a.generated_at.localeCompare(b.generated_at))
    case "client_name_asc": return sorted.sort((a, b) => clientName(a).localeCompare(clientName(b)))
    case "client_name_desc": return sorted.sort((a, b) => clientName(b).localeCompare(clientName(a)))
    default: return sorted.sort((a, b) => b.generated_at.localeCompare(a.generated_at))
  }
}

export const filterGuides = (groups: AppTypes.BenefitsGuideGroup[], query: string) => {
  const needle = query.trim().toLowerCase()
  if(!needle) return groups

  return groups
    .map((group) => ({ ...group, guides: group.guides.filter((g) => clientName(g).toLowerCase().includes(needle)) }))
    .filter((group) => group.guides.length > 0)
}

export const hasRunningGuide = (manifest: AppTypes.BenefitsGuideManifest | undefined) =>
  !!manifest?.groups.some((group) => group.guides.some((guide) => guide.status === "running"))

export const formatTimestamp = (dateStr: string) => {
  const date = new Date(dateStr)
  return date.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
}

const plural = (count: number, one: string, many: string) => `${ count } ${ count === 1 ? one : many }`

// e.g. "14 questions · 5 open · 3 to confirm in the guide"
export const countsSummary = (guide: AppTypes.BenefitsGuideEntry) => {
  const parts = [
    guide.questions.length > 0 ? plural(guide.questions.length, "question", "questions") : null,
    guide.questions.length > 0 ? `${ guide.open_questions } open` : null,
    guide.files ? `${ guide.flags } to confirm in the guide` : null,
  ]
  return parts.filter(Boolean).join(" · ")
}

// Questions in topic order of first appearance, so "Enrollment" stays above "Medical" as the backend listed them
export const groupByTopic = (questions: AppTypes.BenefitsGuideQuestion[]) => {
  const topics = new Map<string, AppTypes.BenefitsGuideQuestion[]>()
  questions.forEach((q) => topics.set(q.topic, [...(topics.get(q.topic) ?? []), q]))
  return [...topics]
}

export const ROLE_LABELS: Record<AppTypes.BenefitsGuideRole, string> = {
  carrier: "Carrier",
  prior_guide: "Prior guide",
  contributions: "Contributions",
  logo: "Logo",
}

// e.g. "SBC · Blue Cross · 1/1/27–1/1/28"
export const profileSummary = (profile: NonNullable<AppTypes.BenefitsGuideAttachment["profile"]>) =>
  [profile.document_type && DOCUMENT_TYPE_LABELS[profile.document_type], profile.carrier, profile.policy_number, profile.policy_period].filter(Boolean).join(" · ")
