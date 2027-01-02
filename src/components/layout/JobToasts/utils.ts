import { DOC_PARAM } from "@utils/hooks"
import * as PolicyCheck from "@components/commercial/containers/PolicyCheckContainer/utils"
import * as CoverageComparison from "@components/commercial/containers/CoverageComparisonContainer/utils"
import * as CoverageGap from "@components/commercial/containers/CoverageGapContainer/utils"
import * as AorPacket from "@components/commercial/containers/AorPacketContainer/utils"
import * as PremiumAudit from "@components/commercial/containers/PremiumAuditContainer/utils"
import * as BenefitsGuide from "@components/benefits/containers/BenefitsGuideContainer/utils"

// Types
import type * as AppTypes from "@context/App/types"

export const JOB_TOASTER_ID = "jobs"

export type JobTool = { name: string, path: string }

export const JOB_TOOLS = {
  policyCheck: { name: "Policy Check", path: "/commercial/policy-check" },
  coverageComparison: { name: "CL Coverage Comparison", path: "/commercial/coverage-comparison" },
  coverageGap: { name: "Coverage Gap", path: "/commercial/coverage-gap" },
  aorPacket: { name: "AOR Packet", path: "/commercial/aor-packet" },
  premiumAudit: { name: "Premium Audit", path: "/commercial/premium-audit" },
  benefitsGuide: { name: "Employee Benefits Guide", path: "/benefits/benefits-guide" },
} satisfies Record<string, JobTool>

// report: a finished document to preview. review: a draft waiting on its owner, opened at its row
export type JobOutcome = "report" | "review" | "answers" | "failed"

export type Job = {
  id: string
  clientName: string
  running: boolean
  outcome: JobOutcome
}

export const OUTCOME_TEXT: Record<JobOutcome, string> = {
  report: "is ready",
  review: "is ready to review",
  answers: "needs your answers",
  failed: "didn't finish",
}

export const jobTitle = (tool: JobTool, job: Job) => `${ tool.name } ${ OUTCOME_TEXT[job.outcome] }`

export const jobDestination = (tool: JobTool, job: Job) =>
  job.outcome === "report" ? `${ tool.path }?${ DOC_PARAM }=${ encodeURIComponent(job.id) }` : tool.path

type ReportEntry = { id: string, status: "running" | "failed" | "done", filename?: string }

const reportJob = (entry: ReportEntry, clientName: string): Job => ({
  id: entry.id,
  clientName,
  running: entry.status === "running",
  outcome: entry.status === "done" && entry.filename ? "report" : "failed",
})

export const policyCheckJobs = (manifest: AppTypes.PolicyCheckManifest) =>
  manifest.groups.flatMap((group) => group.checks).map((check) => reportJob(check, PolicyCheck.clientName(check)))

export const coverageComparisonJobs = (manifest: AppTypes.CoverageComparisonManifest) =>
  manifest.groups.flatMap((group) => group.comparisons).map((comparison) => reportJob(comparison, CoverageComparison.clientName(comparison)))

export const coverageGapJobs = (manifest: AppTypes.CoverageGapManifest) =>
  manifest.groups.flatMap((group) => group.analyses).map((analysis) => reportJob(analysis, CoverageGap.clientName(analysis)))

// Only the draft runs in the background for these two; a build finishes while its owner waits
const draftJob = (entry: { id: string, status: "running" | "failed" | "done" }, clientName: string): Job => ({
  id: entry.id,
  clientName,
  running: entry.status === "running",
  outcome: entry.status === "failed" ? "failed" : "review",
})

export const aorPacketJobs = (manifest: AppTypes.AorPacketManifest) =>
  manifest.groups.flatMap((group) => group.packets).map((packet) => draftJob(packet, AorPacket.clientName(packet)))

export const premiumAuditJobs = (manifest: AppTypes.PremiumAuditManifest) =>
  manifest.groups.flatMap((group) => group.audits).map((audit) => draftJob(audit, PremiumAudit.clientName(audit)))

const guideOutcome = (guide: AppTypes.BenefitsGuideEntry): JobOutcome => {
  // A held guide is marked failed, but it's only waiting on its questions
  if(BenefitsGuide.isHeld(guide)) return "answers"
  if(guide.status === "failed") return "failed"
  if(guide.stage === "built") return "report"
  return guide.open_questions > 0 ? "answers" : "review"
}

export const benefitsGuideJobs = (manifest: AppTypes.BenefitsGuideManifest) =>
  manifest.groups.flatMap((group) => group.guides).map((guide): Job => ({
    id: guide.id,
    clientName: BenefitsGuide.clientName(guide),
    running: guide.status === "running",
    outcome: guideOutcome(guide),
  }))

// Running jobs by tool, kept per tab so one that finishes during a reload or a fresh sign-in still gets its toast
const storageKey = (tool: JobTool) => `boxwood_running_jobs:${ tool.path }`

export const loadRunningIds = (tool: JobTool): string[] => {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(storageKey(tool)) ?? "[]")
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export const saveRunningIds = (tool: JobTool, ids: string[]) => {
  try { sessionStorage.setItem(storageKey(tool), JSON.stringify(ids)) } catch { /* storage blocked */ }
}
