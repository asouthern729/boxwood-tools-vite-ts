export type CommercialTools =
  | "Pre-Renewal Risk Profile"
  | "Renewal Premium Spreadsheet"
  | "CL Renewal Summary"
  | "Proposal Builder"
  | "Policy Check"
  | "CL Coverage Comparison"
  | "Coverage Gap"
  | "AOR Packet"
  | "Premium Audit"

export type PersonalTools =
  | "Download Change Report"
  | "Premium Change Tool"
  | "PL Renewal Summary"

export type BenefitsTools =
  | "Employee Benefits Guide"

export type AllTools = CommercialTools|PersonalTools|BenefitsTools

export type ToolOutputs =
  | "xlsx"
  | "docx"
  | "pdf"

export type DownloadReportManifestEntry = {
  date: string
  filename: string
  sizeBytes: number
}

// Reflects only the most recently generated report — the backend watermark it's read from is
// overwritten each sync run, not kept per report date.
export type DownloadReportLastSync = {
  syncedUntil: string
  tablesTouched: string[]
  rowsEntered: number
}

export type DownloadReportManifest = {
  reports: DownloadReportManifestEntry[]
  lastSync: DownloadReportLastSync | null
}

// One line of business on a renewal document and whether its renewal values are in yet (CL Renewal
// Summary: renewal terms; Renewal Premium Spreadsheet: renewal premium). polno can list several
// policies when the spreadsheet combines them on one row.
export type LineStatus = { title: string, polno: string, renewed: boolean }

// Another tool's document for the same policy terms (backend documentLinks.ts) — the preview modal
// shows a button to it. id is that document's id, the ?doc= key on its tool page.
export type DocumentTool = "cl-renewal-summary" | "renewal-premium-summary"
export type DocumentLink = { tool: DocumentTool, id: string, label: string }
// POST .../linked: the other tool's document for these policy terms. created is false when it already
// existed (a second click, or built since the page loaded) — either way, open id.
export type LinkedDocumentResult = { id: string, created: boolean }

export type RenewalPremiumSummaryManifestEntry = {
  // Opaque, stable document id — the ?doc= key in the page URL. Absent from older backends;
  // use documentId() rather than reading it directly.
  id?: string
  links?: DocumentLink[]
  filename: string
  generated_at: string
  last_refreshed_at?: string
  last_refresh_reason?: string
  // Absent on spreadsheets whose renewal values haven't been recorded yet (the nightly Refresh does it)
  sections?: LineStatus[]
  csr_code: string | null
  csr_name: string | null
  client_name: string
  polnos: string
  renewal_date: string
  renewal_date_label: string
  sizeBytes: number
}

export type RenewalPremiumSummaryCsrGroup = {
  csr_code: string | null
  csr_name: string | null
  summaries: RenewalPremiumSummaryManifestEntry[]
}

export type RenewalPremiumSummaryManifest = {
  groups: RenewalPremiumSummaryCsrGroup[]
}

export type RenewalPremiumSummaryChatMessage = {
  role: "user" | "assistant"
  text: string
}

export type RenewalPremiumSummaryChatTurn = {
  reply: string
  session_id: string
  tool_calls: { name: string; input: unknown }[]
}

// A line of business on the policy in AMS360 that has no section in the archived document.
// Absent on documents archived before the backend started recording it.
export type CoverageGap = {
  polno: string
  line: string
  missing: string
}

export type PreRenewalRiskProfileManifestEntry = {
  filename: string
  generated_at: string
  csr_code: string | null
  csr_name: string | null
  client_name: string
  polnos: string
  renewal_date: string
  renewal_date_label: string
  sizeBytes: number
  coverage_gaps?: CoverageGap[]
}

export type PreRenewalRiskProfileCsrGroup = {
  csr_code: string | null
  csr_name: string | null
  summaries: PreRenewalRiskProfileManifestEntry[]
}

export type PreRenewalRiskProfileManifest = {
  groups: PreRenewalRiskProfileCsrGroup[]
}

export type PreRenewalRiskProfileChatMessage = {
  role: "user" | "assistant"
  text: string
}

export type PreRenewalRiskProfileChatTurn = {
  reply: string
  session_id: string
  tool_calls: { name: string; input: unknown }[]
}

export type RenewalSummaryManifestEntry = {
  // Opaque, stable document id — the ?doc= key in the page URL. Absent from older backends;
  // use documentId() rather than reading it directly.
  id?: string
  links?: DocumentLink[]
  filename: string
  generated_at: string
  last_refreshed_at?: string
  last_refresh_reason?: string
  sections?: LineStatus[]
  csr_code: string | null
  csr_name: string | null
  client_name: string
  polnos: string
  renewal_date: string
  renewal_date_label: string
  sizeBytes: number
  coverage_gaps?: CoverageGap[]
}

export type RenewalSummaryCsrGroup = {
  csr_code: string | null
  csr_name: string | null
  summaries: RenewalSummaryManifestEntry[]
}

export type RenewalSummaryManifest = {
  groups: RenewalSummaryCsrGroup[]
}

export type RenewalSummaryChatMessage = {
  role: "user" | "assistant"
  text: string
}

export type RenewalSummaryChatTurn = {
  reply: string
  session_id: string
  tool_calls: { name: string; input: unknown }[]
}

export type RenewalSummaryQuoteLine = {
  title: string
  carrier: string | null
  annual_premium: number | null
}

export type RenewalSummaryQuote = {
  id: string
  filename: string
  uploaded_at: string
  status: "processing" | "done" | "error"
  error?: string
  lines: RenewalSummaryQuoteLine[]
}
export type PersonalRenewalSummaryManifestEntry = RenewalSummaryManifestEntry
export type PersonalRenewalSummaryCsrGroup = RenewalSummaryCsrGroup
export type PersonalRenewalSummaryManifest = RenewalSummaryManifest
export type PersonalRenewalSummaryChatMessage = RenewalSummaryChatMessage
export type PersonalRenewalSummaryChatTurn = RenewalSummaryChatTurn

export type PersonalPremiumChangeManifestEntry = RenewalSummaryManifestEntry & {
  carriers: string
  current_total: number
  renewal_total: number
  change_amount: number
  change_percent: number | null
  term: "annual" | "six_month"
  note: string
}

export type PersonalPremiumChangeCsrGroup = {
  csr_code: string | null
  csr_name: string | null
  summaries: PersonalPremiumChangeManifestEntry[]
}

export type PersonalPremiumChangeManifest = {
  groups: PersonalPremiumChangeCsrGroup[]
}

export type PersonalPremiumChangeChatMessage = RenewalSummaryChatMessage
export type PersonalPremiumChangeChatTurn = RenewalSummaryChatTurn

export type ProposalSourceKind = "quote_pdf" | "quote_docx" | "quote_xlsx" | "quote_image" | "ams_docx" | "ams_pdf"

export type ProposalAttachment = {
  id: string
  filename: string
  kind: ProposalSourceKind
  status: "processing" | "done" | "error"
  error?: string
}

export type ProposalCreator = {
  sub: string
  name: string
  email: string | null
}

export type ProposalManifestEntry = {
  filename: string
  client_name: string
  line_type: string
  created_by: ProposalCreator
  prepared_by?: string
  generated_at: string
  last_refreshed_at?: string
  last_refresh_reason?: string
  sections: { title: string, carrier: string | null, source: "quote" | "ams", source_file?: string }[]
  sources: { id: string, filename: string, kind: ProposalSourceKind }[]
  sizeBytes: number
}

export type ProposalGroup = {
  prepared_by: string | null
  proposals: ProposalManifestEntry[]
}

export type ProposalManifest = {
  viewer_sub: string
  groups: ProposalGroup[]
}

export type ProposalScope = "mine" | "all"

export type ProposalChatMessage = RenewalSummaryChatMessage
export type ProposalChatTurn = RenewalSummaryChatTurn

// Policy Check (/policy-check/*): staff drop the baseline (quote, binder or expiring policy), the
// compared document (issued or renewal policy) and any references, then a background job checks them
export type PolicyCheckRole = "baseline" | "compared" | "reference"

export type PolicyCheckDocumentType =
  | "quote"
  | "binder"
  | "issued_policy"
  | "renewal_policy"
  | "expiring_policy"
  | "endorsement"
  | "application"
  | "contract"
  | "other"

// Only present once the attachment is read; any field but suggested_role may be null
export type PolicyCheckProfile = {
  document_type: PolicyCheckDocumentType | null
  named_insured: string | null
  carrier: string | null
  policy_number: string | null
  policy_period: string | null
  pages: number | null
  suggested_role: PolicyCheckRole
}

export type PolicyCheckAttachment = {
  id: string
  filename: string
  role: PolicyCheckRole
  status: "processing" | "done" | "error"
  error?: string
  profile?: PolicyCheckProfile
}

export type PolicyCheckStatus = "running" | "failed" | "done"

export type PolicyCheckMode = "quote_to_issued" | "expiring_to_renewal" | "both"

export type PolicyCheckEntry = {
  id: string
  client_name: string | null
  status: PolicyCheckStatus
  error?: string
  mode: PolicyCheckMode | null
  created_by: ProposalCreator
  prepared_by?: string | null
  generated_at: string
  finished_at?: string
  filename?: string
  sizeBytes?: number
  banner?: { level: "red" | "amber" | "green", text: string }
  counts?: { correction: number, confirm: number, housekeeping: number, match: number }
  premium_change?: { baseline: number | null, compared: number | null, change: number | null, percent: number | null }
  sources: { id: string, filename: string, role: PolicyCheckRole }[]
}

export type PolicyCheckGroup = {
  prepared_by: string | null
  checks: PolicyCheckEntry[]
}

export type PolicyCheckManifest = {
  viewer_sub: string
  groups: PolicyCheckGroup[]
}

export type PolicyCheckScope = ProposalScope

export type PolicyCheckChatMessage = RenewalSummaryChatMessage
export type PolicyCheckChatTurn = RenewalSummaryChatTurn

// CL Coverage Comparison (/coverage-comparison/*): staff drop two sets of quote/policy PDFs (each may
// hold several lines) and a background job builds a client-facing Word comparison
export type CoverageComparisonRole = "set_a" | "set_b"

export type CoverageComparisonAttachment = {
  id: string
  filename: string
  role: CoverageComparisonRole
  status: "processing" | "done" | "error"
  error?: string
  profile?: Omit<PolicyCheckProfile, "suggested_role">
}

export type CoverageComparisonEntry = {
  id: string
  client_name: string | null
  status: "running" | "failed" | "done"
  error?: string
  created_by: ProposalCreator
  prepared_by?: string | null
  generated_at: string
  finished_at?: string
  filename?: string
  sizeBytes?: number
  sets?: { a: string, b: string }
  premium?: { a: number | null, b: number | null, difference: number | null }
  key_points?: number
  sources: { id: string, filename: string, role: CoverageComparisonRole }[]
}

export type CoverageComparisonGroup = {
  prepared_by: string | null
  comparisons: CoverageComparisonEntry[]
}

export type CoverageComparisonManifest = {
  viewer_sub: string
  groups: CoverageComparisonGroup[]
}

export type CoverageComparisonScope = ProposalScope

export type CoverageComparisonChatMessage = RenewalSummaryChatMessage
export type CoverageComparisonChatTurn = RenewalSummaryChatTurn

// Coverage Gap (/coverage-gap/*): staff drop a commercial account's policy PDFs (one zone, every file
// is a "policy") plus optional account notes, and a background job builds an internal Word gap analysis
export type CoverageGapAttachment = {
  id: string
  filename: string
  role: "policy"
  status: "processing" | "done" | "error"
  error?: string
  profile?: Omit<PolicyCheckProfile, "suggested_role">
}

export type CoverageGapEntry = {
  id: string
  client_name: string | null
  status: "running" | "failed" | "done"
  error?: string
  created_by: ProposalCreator
  prepared_by?: string | null
  generated_at: string
  finished_at?: string
  filename?: string
  sizeBytes?: number
  sources: { id: string, filename: string, role: "policy" }[]
  has_notes: boolean
  // Only returned to the person who ran it
  notes?: string
  policies?: number
  counts?: { gap: number, confirm: number, high: number }
}

export type CoverageGapGroup = {
  prepared_by: string | null
  analyses: CoverageGapEntry[]
}

export type CoverageGapManifest = {
  viewer_sub: string
  groups: CoverageGapGroup[]
}

export type CoverageGapScope = ProposalScope

export type CoverageGapChatMessage = RenewalSummaryChatMessage
export type CoverageGapChatTurn = RenewalSummaryChatTurn

// AOR Packet (/aor-packet/*): staff drop another agency's policies, dec pages or quotes; a background
// draft reads them into `details`, staff correct those, then a build fills the ACORD 36s and letters
export type AorPacketAttachment = {
  id: string
  filename: string
  status: "processing" | "done" | "error"
  error?: string
  profile?: Omit<PolicyCheckProfile, "suggested_role">
}

export type AorPacketScenario = "mid_term" | "quote" | "renewal"

// Every value is a string and "" means unknown; dates are MM/DD/YYYY
export type AorPacketPolicy = {
  insured: string
  number: string
  eff: string
  exp: string
  line: string
}

export type AorPacketCarrier = {
  name: string
  // Up to 3 lines
  address: string[]
  agency_code: string
  current_agency: string
  current_producer: string
  wholesaler: string
  policies: AorPacketPolicy[]
}

export type AorPacketClient = {
  name: string
  street: string
  city: string
  state: string
  zip: string
  signer: string
  title: string
}

export type AorPacketDetails = {
  scenario: AorPacketScenario | null
  date: string
  effective_date: string
  client: AorPacketClient
  carriers: AorPacketCarrier[]
}

export type AorPacketDocument = {
  kind: "acord36" | "acknowledgment" | "wholesaler_letter" | "appointment_letter"
  label: string
  carrier: string | null
  filename: string
  formats: ("docx" | "pdf")[]
  sizeBytes?: number
}

export type AorPacketEntry = {
  id: string
  client_name: string | null
  status: "running" | "done" | "failed"
  stage: "draft" | "built"
  error?: string
  created_by: ProposalCreator
  prepared_by?: string | null
  generated_at: string
  finished_at?: string
  sources: { id: string, filename: string }[]
  // Only returned to the person who started it, once the draft is done
  details?: AorPacketDetails
  // Goes up with each real change; sent back as base_version so an older copy can't overwrite a newer one
  details_version: number
  review_notes: string[]
  carrier_notes: { title: string, items: string[] }[]
  // What the last build left blank
  blanks: string[]
  // Details were saved since the last build
  needs_rebuild: boolean
  documents: AorPacketDocument[]
}

export type AorPacketGroup = {
  prepared_by: string | null
  packets: AorPacketEntry[]
}

export type AorPacketManifest = {
  viewer_sub: string
  groups: AorPacketGroup[]
}

export type AorPacketScope = ProposalScope

export type AorPacketChatMessage = RenewalSummaryChatMessage
export type AorPacketChatTurn = RenewalSummaryChatTurn & { packet_id: string | null }

// Premium Audit (/premium-audit/*): staff drop a carrier's finished audit; a background draft reads it into
// `details`, staff correct the figures, then a build writes the Word document explaining it to the client
export type PremiumAuditAttachment = AorPacketAttachment

export type PremiumAuditBasis = "Payroll" | "Subcontracted Cost" | "Gross Sales" | "Square Footage" | "Per Unit" | "Admissions" | "Other"
export type PremiumAuditEstimateSource = "printed" | "calculated" | "not_on_policy" | "not_shown"
export type PremiumAuditComparison = "estimated" | "deposit" | "prior_audit"

export type PremiumAuditClass = {
  code: string
  description: string
  // Street address and town, only when the account has more than one location
  location: string
  basis: PremiumAuditBasis
  estimated: number | null
  estimate_source: PremiumAuditEstimateSource
  audited: number | null
  // null when the carrier doesn't print premium by class
  audited_premium: number | null
}

// The server never sends a null amount and refuses one; it's only blank in the form, on a row still being typed
export type PremiumAuditAmount = {
  description: string
  amount: number | null
}

export type PremiumAuditLine = {
  lob: string
  carrier: string
  policy_number: string
  policy_period: string
  // The audited term; differs from the policy period on a multi-year policy
  term: string
  workers_comp: boolean
  // What the audited figures are measured against; prior_audit is a revised audit
  compared_with: PremiumAuditComparison
  estimated_premium: number | null
  audited_premium: number | null
  // As the carrier printed it, negative for a return; only a check on ours
  printed_change: number | null
  classes: PremiumAuditClass[]
  fees: PremiumAuditAmount[]
  // Workers' comp always prints one total under its own heading, so these two don't apply to it
  fees_label: string
  fees_itemized: boolean
  // What Changed and Why; goes to the client
  narrative: string
}

export type PremiumAuditDetails = {
  client_name: string
  policy_term: string
  financed: boolean
  lines: PremiumAuditLine[]
  // Surplus lines only: the invoice's premium, taxes and fees
  billed: PremiumAuditAmount[]
}

// `line` is the position in the saved details.lines; null is the audit as a whole
export type PremiumAuditCheck = {
  line: number | null
  message: string
}

export type PremiumAuditDocument = {
  filename: string
  sizeBytes?: number
  policy_term: string
  // Negative is a return premium
  net_change: number
  lines: { lob: string, carrier: string, change: number }[]
}

export type PremiumAuditEntry = {
  id: string
  client_name: string | null
  status: "running" | "done" | "failed"
  stage: "draft" | "built"
  error?: string
  created_by: ProposalCreator
  prepared_by?: string | null
  generated_at: string
  finished_at?: string
  sources: { id: string, filename: string }[]
  // Only returned to the person who started it, once the draft is done
  details?: PremiumAuditDetails
  // Goes up with each real change; sent back as base_version so an older copy can't overwrite a newer one
  details_version: number
  review_notes: string[]
  // Both describe the saved details. Issues stop a build, warnings don't
  issues: PremiumAuditCheck[]
  warnings: PremiumAuditCheck[]
  // Details were saved since the last build
  needs_rebuild: boolean
  // null until the first build
  document: PremiumAuditDocument | null
}

export type PremiumAuditGroup = {
  prepared_by: string | null
  audits: PremiumAuditEntry[]
}

export type PremiumAuditManifest = {
  viewer_sub: string
  groups: PremiumAuditGroup[]
}

export type PremiumAuditScope = ProposalScope

export type PremiumAuditChatMessage = RenewalSummaryChatMessage
export type PremiumAuditChatTurn = RenewalSummaryChatTurn & { audit_id: string | null }

// Employee Benefits Guide (/benefits-guide/*): staff drop carrier docs (plus an optional prior guide,
// contribution sheet and logo) and fill an intake form; a draft run reads it all and returns open
// questions, then a build (answers merged in) writes the full guide and a 2-page employee overview
export type BenefitsGuideRole = "carrier" | "prior_guide" | "contributions" | "logo"

export type BenefitsGuideAttachment = {
  id: string
  filename: string
  role: BenefitsGuideRole
  status: "processing" | "done" | "error"
  error?: string
  profile?: Omit<PolicyCheckProfile, "suggested_role">
}

export type BenefitsGuidePayBasis = "weekly" | "biweekly" | "semimonthly" | "monthly"

export type BenefitsGuideIntake = {
  employer_name?: string
  employer_short?: string
  plan_year?: string
  open_enrollment?: string
  effective_date?: string
  enrollment_system?: string
  enrollment_url?: string
  company_id?: string
  hr_contact?: string
  agency_contact?: string
  pay_basis?: BenefitsGuidePayBasis
  employee_count?: number
  include_notices?: boolean
  medicare_creditable?: "yes" | "no" | "unknown"
  plan_admin?: string
  ein?: string
  notes?: string
  // Fields filled from last year's guide that staff never touched; the draft flags them and asks to confirm
  unconfirmed?: string[]
}

// GET /benefits-guide/intake-suggestions: the intake values the staged files already answer, merged across
// files; `others` lists what the other files said when they disagreed
export type BenefitsGuideSuggestion<T> = {
  value: T
  source: { attachment_id: string, filename: string, role: BenefitsGuideRole }
  others?: { value: T, filename: string }[]
}

export type BenefitsGuideContact = { name?: string, phone?: string, email?: string }

// GET /benefits-guide/boxwood-staff: active Boxwood employees for the Boxwood contact picker; `me` is the
// signed-in user's empcode when they're on the list
export type BenefitsGuideStaffMember = { empcode: string, name: string, title: string | null, phone: string | null, email: string }
export type BenefitsGuideStaff = { staff: BenefitsGuideStaffMember[], me: string | null }

export type BenefitsGuideIntakeSuggestions = {
  suggestions: {
    employer_name?: BenefitsGuideSuggestion<string>
    employer_short?: BenefitsGuideSuggestion<string>
    plan_year?: BenefitsGuideSuggestion<{ start: string, end: string | null }>
    effective_date?: BenefitsGuideSuggestion<string>
    enrollment_system?: BenefitsGuideSuggestion<string>
    enrollment_url?: BenefitsGuideSuggestion<string>
    company_id?: BenefitsGuideSuggestion<string>
    ein?: BenefitsGuideSuggestion<string>
    // One person, or several when last year's guide listed more
    hr_contact?: BenefitsGuideSuggestion<BenefitsGuideContact | BenefitsGuideContact[]>
    agency_contact?: BenefitsGuideSuggestion<BenefitsGuideContact | BenefitsGuideContact[]>
    plan_admin?: BenefitsGuideSuggestion<BenefitsGuideContact>
    pay_basis?: BenefitsGuideSuggestion<BenefitsGuidePayBasis>
    employee_count?: BenefitsGuideSuggestion<number>
    medicare_creditable?: BenefitsGuideSuggestion<"yes" | "no">
  }
  // An employer logo pulled out of last year's guide or the contribution sheet, already saved as a logo
  // attachment; last year's guide wins
  logo?: { attachment_id: string, filename: string, source: { attachment_id: string, filename: string, role: BenefitsGuideRole } }
  // Files still being read; ask again as each one finishes
  reading: number
}

export type BenefitsGuideQuestion = {
  id: string
  topic: string
  question: string
  answer: string | null
}

export type BenefitsGuideEntry = {
  id: string
  client_name: string
  status: "running" | "done" | "failed"
  stage: "draft" | "built"
  error?: string
  prepared_by?: string | null
  created_by: ProposalCreator
  generated_at: string
  finished_at?: string
  sources: { id: string, filename: string, role: BenefitsGuideRole }[]
  // Only returned to the person who started it
  intake?: BenefitsGuideIntake
  questions: BenefitsGuideQuestion[]
  open_questions: number
  flags: number
  discrepancies: string[]
  changes: string[]
  files?: { guide: string, overview: string }
  pages?: { guide: number, overview: number }
  warnings: string[]
  compliance_notice: string
}

export type BenefitsGuideGroup = {
  prepared_by: string | null
  guides: BenefitsGuideEntry[]
}

export type BenefitsGuideManifest = {
  viewer_sub: string
  groups: BenefitsGuideGroup[]
}

export type BenefitsGuideScope = ProposalScope

export type BenefitsGuideChatMessage = RenewalSummaryChatMessage
export type BenefitsGuideChatTurn = RenewalSummaryChatTurn & { guide_id: string | null }

export type JobRun = {
  started_at: string
  finished_at: string
  ok: boolean
  summary: string | null
}

export type JobStatus = {
  job: string
  label: string
  schedule: string
  last_run: JobRun | null
  last_success_at: string | null
  overdue: boolean
  expected_at: string | null
  next_run_at: string | null
}

export type DownloadTool =
  | "cl-renewal-summary"
  | "renewal-premium-summaries"
  | "risk-profile"
  | "pl-renewal-premium-change"
  | "proposal-builder"
  | "policy-check"
  | "coverage-comparison"
  | "coverage-gap"
  | "aor-packet"
  | "premium-audit"
  | "benefits-guide"
  | "pl-renewal-summary"
  | "download-report"

export type DownloadCounts = Partial<Record<DownloadTool | "chat-link", number>>

// Boxwood Assistant (POST /assistant/chat). Stateless: each turn sends the conversation so far.
export type AssistantMessage = { role: "user" | "assistant", content: string }
export type AssistantContext = { path: string, tool: string | null }
// A file attached to the Assistant chat (POST /assistant/attachments); expires 24 hours after upload
export type AssistantAttachment = { id: string, filename: string, pages: number, uploaded_at: string }
