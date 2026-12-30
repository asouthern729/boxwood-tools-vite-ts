// Types
import * as AppTypes from '@context/App/types'

// Components
import DownloadChangeReportContainer from '@components/personal/containers/DownloadChangeReportContainer'
import RenewalPremiumSummaryContainer from '@components/commercial/containers/RenewalPremiumSummaryContainer'
import PreRenewalRiskProfileContainer from '@components/commercial/containers/PreRenewalRiskProfileContainer'
import PremiumChangeToolContainer from '@components/personal/containers/PremiumChangeToolContainer'
import RenewalSummaryContainer from '@components/commercial/containers/RenewalSummaryContainer'
import PersonalRenewalSummaryContainer from '@components/personal/containers/RenewalSummaryContainer'
import ProposalBuilderContainer from '@components/commercial/containers/ProposalBuilderContainer'
import PolicyCheckContainer from '@components/commercial/containers/PolicyCheckContainer'
import CoverageComparisonContainer from '@components/commercial/containers/CoverageComparisonContainer'
import CoverageGapContainer from '@components/commercial/containers/CoverageGapContainer'
import AorPacketContainer from '@components/commercial/containers/AorPacketContainer'
import PremiumAuditContainer from '@components/commercial/containers/PremiumAuditContainer'
import BenefitsGuideContainer from '@components/benefits/containers/BenefitsGuideContainer'

// Keyed by "section/slug" since both teams have a renewal-summary route
export const toolNames: Record<string, AppTypes.AllTools> = {
  "commercial/pre-renewal-risk-profile": "Pre-Renewal Risk Profile",
  "commercial/renewal-premium-summary": "Renewal Premium Spreadsheet",
  "commercial/renewal-summary": "CL Renewal Summary",
  "commercial/proposal-builder": "Proposal Builder",
  "commercial/policy-check": "Policy Check",
  "commercial/coverage-comparison": "CL Coverage Comparison",
  "commercial/coverage-gap": "Coverage Gap",
  "commercial/aor-packet": "AOR Packet",
  "commercial/premium-audit": "Premium Audit",
  "personal/download-change-report": "Download Change Report",
  "personal/premium-change-tool": "Premium Change Tool",
  "personal/renewal-summary": "PL Renewal Summary",
  "benefits/benefits-guide": "Employee Benefits Guide",
}

export const handleToolContent = (toolName: AppTypes.AllTools) => {
  switch(toolName) {
    case "Pre-Renewal Risk Profile":
      return PreRenewalRiskProfileContainer
    case "Renewal Premium Spreadsheet":
      return RenewalPremiumSummaryContainer
    case "CL Renewal Summary":
      return RenewalSummaryContainer
    case "PL Renewal Summary":
      return PersonalRenewalSummaryContainer
    case "Proposal Builder":
      return ProposalBuilderContainer
    case "Policy Check":
      return PolicyCheckContainer
    case "CL Coverage Comparison":
      return CoverageComparisonContainer
    case "Coverage Gap":
      return CoverageGapContainer
    case "AOR Packet":
      return AorPacketContainer
    case "Premium Audit":
      return PremiumAuditContainer
    case "Employee Benefits Guide":
      return BenefitsGuideContainer
    case "Download Change Report":
      return DownloadChangeReportContainer
    case "Premium Change Tool":
      return PremiumChangeToolContainer
    default:
      return null
  }
}
// Mirrors the cron jobs in boxwood-mcp-ts (crontab -l / scripts/*.sh) — keep in sync if a schedule changes.
// Times are America/Chicago wall-clock; "last run" is the most recent scheduled time, not a confirmed job result.
const SCHEDULE_TZ = "America/Chicago"

export type ToolSchedule = {
  label: string
  hour: number
  minute: number
  runsOn: (dayOfWeek: number, dayOfMonth: number) => boolean
}

const WEEKDAYS_8AM: ToolSchedule = { label: "Weekdays at 8:00 AM CT", hour: 8, minute: 0, runsOn: (dow) => dow >= 1 && dow <= 5 }
const WEEKDAYS_830AM: ToolSchedule = { label: "Weekdays at 8:30 AM CT", hour: 8, minute: 30, runsOn: (dow) => dow >= 1 && dow <= 5 }
const WEEKDAYS_9AM: ToolSchedule = { label: "Weekdays at 9:00 AM CT", hour: 9, minute: 0, runsOn: (dow) => dow >= 1 && dow <= 5 }
const MONTHLY_1ST_830AM: ToolSchedule = { label: "1st of each month at 8:30 AM CT", hour: 8, minute: 30, runsOn: (_dow, dom) => dom === 1 }

export const toolSchedules: Record<string, ToolSchedule> = {
  "/commercial/renewal-premium-summary": MONTHLY_1ST_830AM,
  "/commercial/pre-renewal-risk-profile": MONTHLY_1ST_830AM,
  "/commercial/renewal-summary": WEEKDAYS_9AM,
  "/personal/download-change-report": WEEKDAYS_8AM,
  "/personal/premium-change-tool": WEEKDAYS_830AM,
  "/personal/renewal-summary": WEEKDAYS_9AM,
}

const chicagoParts = (date: Date) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: SCHEDULE_TZ, hourCycle: "h23",
    year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric",
  }).formatToParts(date)
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value)
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute") }
}

// Converts a Chicago wall-clock time to an instant by measuring the zone offset at that moment
const chicagoTimeToDate = (year: number, month: number, day: number, hour: number, minute: number) => {
  const asUtc = Date.UTC(year, month - 1, day, hour, minute)
  const p = chicagoParts(new Date(asUtc))
  const offset = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - asUtc
  return new Date(asUtc - offset)
}

export const getScheduleRuns = (schedule: ToolSchedule, now = new Date()) => {
  const today = chicagoParts(now)
  let lastRun: Date | null = null
  let nextRun: Date | null = null

  for(let offset = -40; offset <= 40; offset++) {
    const day = new Date(Date.UTC(today.year, today.month - 1, today.day + offset))
    if(!schedule.runsOn(day.getUTCDay(), day.getUTCDate())) continue

    const run = chicagoTimeToDate(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate(), schedule.hour, schedule.minute)
    if(run <= now) lastRun = run
    else if(!nextRun) nextRun = run
  }

  return { lastRun, nextRun }
}

export const formatScheduleRun = (date: Date | null) =>
  date ?
    date.toLocaleString("en-US", { timeZone: SCHEDULE_TZ, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) :
    "—"

export const toolJobs: Record<string, string[]> = {
  "/commercial/renewal-premium-summary": ["monthly-renewal-premium-summaries", "renewal-premium-summary-refresh"],
  "/commercial/pre-renewal-risk-profile": ["monthly-risk-profiles"],
  "/commercial/renewal-summary": ["cl-renewal-summaries"],
  "/personal/download-change-report": ["morning-download"],
  "/personal/premium-change-tool": ["pl-premium-change"],
  "/personal/renewal-summary": ["pl-renewal-summary"],
}

const UNHIGHLIGHTED_JOBS = ["morning-download"]

export const splitJobSummary = (job: string, summary: string) =>
  UNHIGHLIGHTED_JOBS.includes(job) ?
    [summary] :
    summary.split(/\b((?:Built|Updated|rebuilt) \d+)/)

export const getJobLastRun =({ last_run, overdue }: AppTypes.JobStatus) => {
  const when = formatScheduleRun(last_run ? new Date(last_run.started_at) : null)

  if(last_run && !last_run.ok) return { warn: true, text: `Last run failed ${ when }` }
  if(overdue) return { warn: true, text: `Last run ${ when } — overdue` }
  return { warn: false, text: `Last run ${ when }` }
}
