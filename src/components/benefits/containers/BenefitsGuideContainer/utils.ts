// Types
import type * as AppTypes from "@context/App/types"
import type { PreviewDocument } from "@components/team/utils/DocumentPreview/types"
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
  { role: "logo", label: "Employer logo", hint: "Optional — we'll use the logo from last year's guide if it has a good one", accept: ["image"], single: true },
]

// Contacts are typed as name, phone and email, then joined into the one free-text value the backend takes
// The plan administrator is one contact typed into three boxes; the employer and Boxwood sides hold a list
// of people each (see IntakeDraft.hr / .boxwood)
export const CONTACT_FIELDS = ["plan_admin"] as const
type ContactField = typeof CONTACT_FIELDS[number]
type PeopleField = "hr_contact" | "agency_contact"
export const CONTACT_PARTS = ["name", "phone", "email"] as const
type ContactPart = typeof CONTACT_PARTS[number]
export type ContactKey = `${ ContactField }_${ ContactPart }`

// Form-only keys: open enrollment is two dates joined into one intake string, "Mid-year / other" on the
// plan year select opens a text box, and each contact is three boxes
type IntakeKey = Exclude<keyof AppTypes.BenefitsGuideIntake, "include_notices" | "open_enrollment" | "unconfirmed" | ContactField | PeopleField> | "oe_start" | "oe_end" | "plan_year_other" | ContactKey

export type IntakeField = {
  key: Exclude<IntakeKey, "oe_end" | "plan_year_other" | ContactKey> | ContactField | PeopleField
  label: string
  placeholder?: string
  hint?: string
  kind: "text" | "number" | "textarea" | "select" | "date" | "daterange" | "planyear" | "contact" | "people" | "staff"
  options?: { value: string, label: string }[]
}

export const INTAKE_FIELDS: IntakeField[] = [
  { key: "employer_name", label: "Employer name", placeholder: "Acme Manufacturing, LLC", kind: "text" },
  { key: "employer_short", label: "Short name", placeholder: "Acme", kind: "text" },
  { key: "plan_year", label: "Plan year", kind: "planyear" },
  { key: "effective_date", label: "Effective date", kind: "date" },
  { key: "oe_start", label: "Open enrollment", kind: "daterange" },
  { key: "pay_basis", label: "Pay basis", kind: "select", options: [
    { value: "", label: "Not set" },
    { value: "weekly", label: "Weekly" },
    { value: "biweekly", label: "Biweekly" },
    { value: "semimonthly", label: "Semimonthly" },
    { value: "monthly", label: "Monthly" },
  ] },
  { key: "hr_contact", label: "Employer HR / enrollment help", hint: "Who employees ask about eligibility and enrollment; an outside HR firm counts", kind: "people" },
  { key: "agency_contact", label: "Boxwood contacts", kind: "staff" },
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
  { key: "plan_admin", label: "Plan administrator", kind: "contact" },
  { key: "ein", label: "EIN", placeholder: "12-3456789", kind: "text" },
  { key: "notes", label: "Notes", placeholder: "Anything the documents won't show: eligibility rules, waiting periods, value-adds the client wants called out…", kind: "textarea" },
]

export const PLAN_YEAR_OTHER = "other"

// This year through two years out, in order
export const planYearOptions = (now = new Date()) => {
  const year = now.getFullYear()
  return [
    { value: "", label: "Not set" },
    ...[year, year + 1, year + 2].map((y) => ({ value: String(y), label: String(y) })),
    { value: PLAN_YEAR_OTHER, label: "Mid-year / other…" },
  ]
}

export type ContactRow = { name: string, phone: string, email: string }

export const EMPTY_ROW: ContactRow = { name: "", phone: "", email: "" }

// What the form holds: every value as typed (dates as yyyy-mm-dd), the notices toggle, the employer's
// people and the Boxwood staff picked (empcodes). hr / boxwood stay undefined until someone edits them,
// so the files (and, for Boxwood, the signed-in user) can fill them
export type IntakeDraft = {
  values: Partial<Record<IntakeKey, string>>
  include_notices: boolean
  hr?: ContactRow[]
  boxwood?: string[]
}

// The form as it stands, with everything filled in: what's sent and what's counted
export type IntakeView = {
  values: IntakeDraft["values"]
  include_notices: boolean
  hr: ContactRow[]
  boxwood: AppTypes.BenefitsGuideStaffMember[]
}

export type IntakeKeyName = IntakeKey

export const EMPTY_INTAKE: IntakeDraft = { values: {}, include_notices: true }

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

// "2027-01-01" -> "January 1, 2027": spelled out so month and day can't be swapped
export const longDate = (iso: string) => {
  const m = iso.match(ISO_DATE)
  if(!m) return iso
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })
}

const openEnrollment = (start?: string, end?: string) => {
  if(start && end) return `${ longDate(start) } – ${ longDate(end) }`
  if(start) return `Starts ${ longDate(start) }`
  if(end) return `Ends ${ longDate(end) }`
  return ""
}

// The plan year when it's a plain calendar year ("2027"); null when unset or mid-year / other
export const calendarPlanYear = (values: IntakeDraft["values"]) =>
  values.plan_year && /^\d{4}$/.test(values.plan_year) ? Number(values.plan_year) : null

// True when an effective date falls outside a calendar plan year (only a warning; the draft still runs)
export const outsidePlanYear = (values: IntakeDraft["values"]) => {
  const year = calendarPlanYear(values)
  return year !== null && !!values.effective_date && !values.effective_date.startsWith(`${ year }-`)
}

// Where the effective date goes when a calendar plan year is picked: the same month and day in that
// year, or January 1 when it's empty (Feb 29 becomes Feb 28 outside a leap year)
export const effectiveDateForPlanYear = (current: string | undefined, year: number) => {
  const m = current?.match(ISO_DATE)
  if(!m) return `${ year }-01-01`
  const leap = new Date(year, 1, 29).getMonth() === 1
  const day = m[2] === "02" && m[3] === "29" && !leap ? "28" : m[3]
  return `${ year }-${ m[2] }-${ day }`
}

// Open enrollment has to end after it starts (dates are yyyy-mm-dd, so they compare as strings)
export const openEnrollmentInvalid = (values: IntakeDraft["values"]) =>
  !!values.oe_start && !!values.oe_end && values.oe_end <= values.oe_start

// The day after a yyyy-mm-dd date, for the end picker's lower bound
export const dayAfter = (iso: string) => {
  const m = iso.match(ISO_DATE)
  if(!m) return undefined
  const next = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + 1)
  return `${ next.getFullYear() }-${ String(next.getMonth() + 1).padStart(2, "0") }-${ String(next.getDate()).padStart(2, "0") }`
}

const EXTENSION = /^(.*?)\s*(?:x|ext\.?|extension)\s*(\d{1,6})$/i
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

// A US number: 10 digits (or 11 with a leading 1), with an optional extension such as "x204"
const phoneParts = (text: string) => {
  const ext = text.trim().match(EXTENSION)
  const main = ext ? ext[1] : text.trim()
  if(/[^\d\s().+-]/.test(main)) return null
  const digits = main.replace(/\D/g, "")
  const ten = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits
  return ten.length === 10 ? { digits: ten, ext: ext?.[2] } : null
}

// "5551234567 ext 12" -> "(555) 123-4567 x12"; left as typed when it isn't a valid number
export const formatPhone = (text: string) => {
  const parts = phoneParts(text)
  if(!parts) return text
  const { digits, ext } = parts
  return `(${ digits.slice(0, 3) }) ${ digits.slice(3, 6) }-${ digits.slice(6) }${ ext ? ` x${ ext }` : "" }`
}

// Why a contact box's value isn't accepted; null when it's fine or empty (every part is optional)
export const contactPartError = (part: ContactPart, value: string | undefined) => {
  const trimmed = value?.trim()
  if(!trimmed) return null
  if(part === "phone" && !phoneParts(trimmed)) return "Enter a 10-digit phone number, e.g. (555) 123-4567 x204."
  if(part === "email" && !EMAIL.test(trimmed)) return "Enter an email address, e.g. hr@acme.com."
  return null
}

const rowInvalid = (row: ContactRow) => CONTACT_PARTS.some((part) => contactPartError(part, row[part]))

export const contactsInvalid = (view: IntakeView) =>
  CONTACT_FIELDS.some((field) => CONTACT_PARTS.some((part) => contactPartError(part, view.values[`${ field }_${ part }`]))) ||
  view.hr.some(rowInvalid)

// e.g. "Jane Smith · (555) 123-4567 · jane@acme.com", or just "hr@acme.com" for a shared inbox. An invalid
// part never goes out (Draft is held, but a chat turn could still send the intake)
const joinContact = (row: Partial<ContactRow>) =>
  CONTACT_PARTS
    .map((part) => ({ part, value: row[part]?.trim() }))
    .filter(({ part, value }) => value && !contactPartError(part, value))
    .map(({ part, value }) => (part === "phone" ? formatPhone(value!) : value))
    .join(" · ")

// Several people go out in one string, "; " between them
const joinPeople = (rows: Partial<ContactRow>[]) => rows.map(joinContact).filter(Boolean).join("; ")

const staffRow = (member: AppTypes.BenefitsGuideStaffMember): Partial<ContactRow> => ({
  name: member.title ? `${ member.name }, ${ member.title }` : member.name,
  phone: member.phone ?? "",
  email: member.email,
})

// Drops blanks so anything left out is read from the documents or becomes a question; the backend
// defaults include_notices to true
export const intakePayload = (draft: IntakeView, unconfirmed: string[] = []): AppTypes.BenefitsGuideIntake => {
  const { oe_start, oe_end, plan_year, plan_year_other, effective_date, employee_count, ...rest } = draft.values
  const payload: Record<string, unknown> = {}
  const contactKeys = new Set<string>(CONTACT_FIELDS.flatMap((field) => CONTACT_PARTS.map((part) => `${ field }_${ part }`)))

  Object.entries(rest).forEach(([key, value]) => {
    const trimmed = value?.trim()
    if(trimmed && !contactKeys.has(key)) payload[key] = trimmed
  })

  CONTACT_FIELDS.forEach((field) => {
    const joined = joinContact({ name: draft.values[`${ field }_name`], phone: draft.values[`${ field }_phone`], email: draft.values[`${ field }_email`] })
    if(joined) payload[field] = joined
  })

  const hr = joinPeople(draft.hr)
  if(hr) payload.hr_contact = hr

  const boxwood = joinPeople(draft.boxwood.map(staffRow))
  if(boxwood) payload.agency_contact = boxwood

  const planYear = (plan_year === PLAN_YEAR_OTHER ? plan_year_other : plan_year)?.trim()
  if(planYear) payload.plan_year = planYear

  if(effective_date) payload.effective_date = longDate(effective_date)

  // A backwards range never goes out; Draft is held until it's fixed
  const enrollment = openEnrollmentInvalid(draft.values) ? "" : openEnrollment(oe_start, oe_end)
  if(enrollment) payload.open_enrollment = enrollment

  const count = Number(employee_count?.trim())
  if(employee_count?.trim() && Number.isFinite(count) && count > 0) payload.employee_count = Math.round(count)

  if(!draft.include_notices) payload.include_notices = false

  // Only fields that actually went out (an invalid contact part is dropped above)
  const flagged = unconfirmed.filter((key) => key in payload)
  if(flagged.length > 0) payload.unconfirmed = flagged

  return payload as AppTypes.BenefitsGuideIntake
}

// Where a field's value came from, for the note under it
export type FieldSource = {
  filename: string
  role: AppTypes.BenefitsGuideRole
  // What the other files said, when they disagreed
  others: { label: string, filename: string }[]
}

export type SuggestedIntake = {
  values: IntakeDraft["values"]
  sources: Partial<Record<IntakeField["key"], FieldSource>>
  // People from last year's guide; Boxwood names are matched to the staff list in the hook
  hr: ContactRow[]
  boxwood: ContactRow[]
}

// The form keys a field's value lives under
export const fieldValueKeys = (field: Exclude<IntakeField["key"], PeopleField>): IntakeKey[] =>
  (CONTACT_FIELDS as readonly string[]).includes(field) ? CONTACT_PARTS.map((part) => `${ field }_${ part }` as ContactKey) :
  field === "plan_year" ? ["plan_year", "plan_year_other"] :
  field === "oe_start" ? ["oe_start", "oe_end"] :
  [field as IntakeKey]

const UPPER_WORDS = new Set(["LLC", "LLP", "LP", "PC", "PA", "PLLC", "USA", "US", "II", "III", "IV", "DBA", "CPA"])

// "DODD ELECTRIC, INC." -> "Dodd Electric, Inc."; names that already have lowercase are left alone
export const titleCaseName = (name: string) =>
  /[a-z]/.test(name) ? name : name.toLowerCase().replace(/\b[a-z][a-z']*/g, (word) =>
    UPPER_WORDS.has(word.toUpperCase()) ? word.toUpperCase() : word[0].toUpperCase() + word.slice(1))

const shortDate = (iso: string) => {
  const m = iso.match(ISO_DATE)
  return m ? `${ Number(m[2]) }/${ Number(m[3]) }/${ m[1] }` : iso
}

// Jan 1 – Dec 31 of a year on the select becomes that option; anything else goes in the "other" box
const planYearValues = ({ start, end }: { start: string, end: string | null }) => {
  const year = start.slice(0, 4)
  const calendar = start.endsWith("-01-01") && (!end || end === `${ year }-12-31`)
  if(calendar && planYearOptions().some((o) => o.value === year)) return { plan_year: year }
  return { plan_year: PLAN_YEAR_OTHER, plan_year_other: end ? `${ shortDate(start) } – ${ shortDate(end) }` : calendar ? year : `Starts ${ shortDate(start) }` }
}

const contactLabel = (contact: AppTypes.BenefitsGuideContact) =>
  [contact.name, contact.phone && formatPhone(contact.phone), contact.email].filter(Boolean).join(" · ")

const asRows = (value: AppTypes.BenefitsGuideContact | AppTypes.BenefitsGuideContact[]): ContactRow[] =>
  (Array.isArray(value) ? value : [value])
    .map((c) => ({ name: c.name?.trim() ?? "", phone: c.phone?.trim() ? formatPhone(c.phone.trim()) : "", email: c.email?.trim() ?? "" }))
    .filter((row) => row.name || row.phone || row.email)

const peopleLabel = (value: AppTypes.BenefitsGuideContact | AppTypes.BenefitsGuideContact[]) =>
  (Array.isArray(value) ? value : [value]).map(contactLabel).join("; ")

// The form values for one suggestion, and how to show one in a "files disagree" note
const suggestionValues = (key: keyof AppTypes.BenefitsGuideIntakeSuggestions["suggestions"], value: unknown): { values: IntakeDraft["values"], label: string } => {
  if(key === "plan_year") {
    const values = planYearValues(value as { start: string, end: string | null })
    return { values, label: values.plan_year_other ?? values.plan_year }
  }
  if((CONTACT_FIELDS as readonly string[]).includes(key)) {
    const contact = value as AppTypes.BenefitsGuideContact
    const values: IntakeDraft["values"] = {}
    CONTACT_PARTS.forEach((part) => {
      const text = contact[part]?.trim()
      if(text) values[`${ key as ContactField }_${ part }`] = part === "phone" ? formatPhone(text) : text
    })
    return { values, label: contactLabel(contact) }
  }
  if(key === "hr_contact" || key === "agency_contact") return { values: {}, label: peopleLabel(value as AppTypes.BenefitsGuideContact) }
  if(key === "effective_date") return { values: { effective_date: String(value) }, label: longDate(String(value)) }
  if(key === "employer_name") return { values: { employer_name: titleCaseName(String(value)) }, label: titleCaseName(String(value)) }
  return { values: { [key]: String(value) }, label: String(value) }
}

// Turns the merged suggestions into form values plus where each came from. Suggestions from a file
// that's no longer staged are dropped, so removing a file clears what it filled
export const suggestedIntake = (data: AppTypes.BenefitsGuideIntakeSuggestions | undefined, stagedIds: Set<string>): SuggestedIntake => {
  const result: SuggestedIntake = { values: {}, sources: {}, hr: [], boxwood: [] }
  if(!data) return result

  Object.entries(data.suggestions).forEach(([key, suggestion]) => {
    if(!suggestion || !stagedIds.has(suggestion.source.attachment_id)) return
    const field = key as keyof AppTypes.BenefitsGuideIntakeSuggestions["suggestions"]
    const { values } = suggestionValues(field, suggestion.value)
    Object.assign(result.values, values)
    if(field === "hr_contact") result.hr = asRows(suggestion.value as AppTypes.BenefitsGuideContact)
    if(field === "agency_contact") result.boxwood = asRows(suggestion.value as AppTypes.BenefitsGuideContact)
    result.sources[field] = {
      filename: suggestion.source.filename,
      role: suggestion.source.role,
      others: (suggestion.others ?? []).map((other) => ({ label: suggestionValues(field, other.value).label, filename: other.filename })),
    }
  })

  return result
}

const hasValue = (view: IntakeView, field: IntakeField["key"]) => {
  const { values } = view
  if(field === "hr_contact") return view.hr.some((row) => row.name.trim() || row.phone.trim() || row.email.trim())
  if(field === "agency_contact") return view.boxwood.length > 0
  if(field === "plan_year") return !!values.plan_year && (values.plan_year !== PLAN_YEAR_OTHER || !!values.plan_year_other?.trim())
  return fieldValueKeys(field).some((key) => !!values[key]?.trim())
}

// A Boxwood person from last year's guide, standing in for a staff record when the staff list can't load
export const asStaffMember = (row: ContactRow): AppTypes.BenefitsGuideStaffMember =>
  ({ empcode: "", name: row.name, title: null, phone: row.phone || null, email: row.email })

// Boxwood names from last year's guide, matched to current staff by name (titles and case ignored);
// anyone who's left is dropped
export const matchStaff = (rows: ContactRow[], staff: AppTypes.BenefitsGuideStaffMember[]) => {
  const norm = (name: string) => name.split(",")[0].trim().toLowerCase().replace(/\s+/g, " ")
  return rows
    .map((row) => staff.find((member) => norm(member.name) === norm(row.name) || (!!row.email && member.email.toLowerCase() === row.email.toLowerCase()))?.empcode)
    .filter((code, i, all): code is string => !!code && all.indexOf(code) === i)
}

// e.g. { filled: 9, total: 15, fromFiles: 7 } for the collapsed header; notes don't count
export const intakeCounts = (view: IntakeView, sources: SuggestedIntake["sources"]) => {
  const fields = INTAKE_FIELDS.filter((field) => field.key !== "notes")
  return {
    filled: fields.filter((field) => hasValue(view, field.key)).length,
    total: fields.length,
    fromFiles: fields.filter((field) => sources[field.key]).length,
  }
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

// Drops groups with nothing to show; the server sends an empty one to someone with no items yet
export const filterGuides = (groups: AppTypes.BenefitsGuideGroup[], query: string) => {
  const needle = query.trim().toLowerCase()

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

// A build the backend held back because something still needs an answer (it appends new questions);
// that's a to-do, not an error
export const isHeld = (guide: AppTypes.BenefitsGuideEntry) =>
  guide.status === "failed" && guide.questions.some((q) => !q.answer?.trim())

export const LEAVE_IT_OUT = "Leave it out"

// e.g. "14 questions · 5 open"
export const countsSummary = (guide: AppTypes.BenefitsGuideEntry) => {
  const parts = [
    guide.questions.length > 0 ? plural(guide.questions.length, "question", "questions") : null,
    guide.questions.length > 0 ? `${ guide.open_questions } open` : null,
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

export const overviewDocumentId = (guide: AppTypes.BenefitsGuideEntry) => `${ guide.id }-overview`

// Keyed by the guide rather than its filenames, so links survive a rebuild
export const previewDocuments = (groups: AppTypes.BenefitsGuideGroup[]): PreviewDocument[] =>
  groups.flatMap((group) => group.guides).flatMap((guide) => guide.files ? [
    {
      id: guide.id,
      filename: guide.files.guide,
      title: clientName(guide),
      shareName: `${ clientName(guide) } Employee Benefits Guide`,
    },
    {
      id: overviewDocumentId(guide),
      filename: guide.files.overview,
      title: `${ clientName(guide) } — Overview`,
      shareName: `${ clientName(guide) } Benefits Overview`,
    },
  ] : [])
