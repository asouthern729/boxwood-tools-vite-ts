import { useEffect, useRef } from "react"
import { useLocation } from "react-router"
import { toast } from "sonner"
import { hasFreshToken } from "@context/Auth/AuthActions"
import { usePolicyCheckManifest } from "@components/commercial/containers/PolicyCheckContainer/hooks"
import { useCoverageComparisonManifest } from "@components/commercial/containers/CoverageComparisonContainer/hooks"
import { useCoverageGapManifest } from "@components/commercial/containers/CoverageGapContainer/hooks"
import { useAorPacketManifest } from "@components/commercial/containers/AorPacketContainer/hooks"
import { usePremiumAuditManifest } from "@components/commercial/containers/PremiumAuditContainer/hooks"
import { useBenefitsGuideManifest } from "@components/benefits/containers/BenefitsGuideContainer/hooks"
import { JOB_TOASTER_ID, JOB_TOOLS, aorPacketJobs, benefitsGuideJobs, coverageComparisonJobs, coverageGapJobs, loadRunningIds, policyCheckJobs, premiumAuditJobs, saveRunningIds } from "./utils"

// Types
import type { Job, JobTool } from "./utils"

// Components
import { JobToast } from "./components"

const showJobToast = (tool: JobTool, job: Job) =>
  toast.custom((toastId) => (
    <JobToast
      tool={tool}
      job={job}
      onDismiss={() => toast.dismiss(toastId)} />
  ), { id: `${ tool.path }:${ job.id }`, toasterId: JOB_TOASTER_ID, duration: Infinity })

// Toasts each job that was running and now isn't. The tool's own page shows that in its list already
const useFinishedJobs = <M,>(tool: JobTool, manifest: M | undefined, toJobs: (manifest: M) => Job[]) => {
  const { pathname } = useLocation()
  const pathRef = useRef(pathname)
  useEffect(() => { pathRef.current = pathname })

  useEffect(() => {
    if(!manifest) return

    const jobs = toJobs(manifest)
    const wasRunning = loadRunningIds(tool)
    saveRunningIds(tool, jobs.filter((job) => job.running).map((job) => job.id))

    if(pathRef.current === tool.path) return
    jobs
      .filter((job) => !job.running && wasRunning.includes(job.id))
      .forEach((job) => showJobToast(tool, job))
  }, [tool, manifest, toJobs])
}

// Watches the viewer's own jobs on every page. These are the tool pages' own queries, so they share a
// cache and only poll while something is running. Paused without a fresh token: a request would
// otherwise send someone to sign in from a page that wasn't asking for anything.
export const useJobToasts = () => {
  useFinishedJobs(JOB_TOOLS.policyCheck, usePolicyCheckManifest("mine", hasFreshToken).data, policyCheckJobs)
  useFinishedJobs(JOB_TOOLS.coverageComparison, useCoverageComparisonManifest("mine", hasFreshToken).data, coverageComparisonJobs)
  useFinishedJobs(JOB_TOOLS.coverageGap, useCoverageGapManifest("mine", hasFreshToken).data, coverageGapJobs)
  useFinishedJobs(JOB_TOOLS.aorPacket, useAorPacketManifest("mine", hasFreshToken).data, aorPacketJobs)
  useFinishedJobs(JOB_TOOLS.premiumAudit, usePremiumAuditManifest("mine", hasFreshToken).data, premiumAuditJobs)
  useFinishedJobs(JOB_TOOLS.benefitsGuide, useBenefitsGuideManifest("mine", hasFreshToken).data, benefitsGuideJobs)
}
