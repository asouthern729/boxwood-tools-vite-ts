import { useNavigate } from "react-router"
import { rowFocusState } from "@utils/hooks"
import { TOAST_STYLE } from "../Toast/utils"
import { OUTCOME_TEXT, jobDestination, jobTitle } from "./utils"

// Types
import type { Job, JobTool } from "./utils"

type JobToastProps = {
  tool: JobTool
  job: Job
  onDismiss: () => void
}

export const JobToast = ({ tool, job, onDismiss }: JobToastProps) => {
  const navigate = useNavigate()
  const title = jobTitle(tool, job)

  const open = () => {
    navigate(jobDestination(tool, job), { state: job.outcome === "report" ? null : rowFocusState(job.id) })
    onDismiss()
  }

  return (
    <div style={TOAST_STYLE} className="flex w-max max-w-[calc(100vw-2rem)] items-center gap-4 px-4 pt-3 pb-2 shadow-lg">
      <div className="min-w-0 flex-1">
        <p>{tool.name} <span className="opacity-70">{OUTCOME_TEXT[job.outcome]}</span></p>
        <p className="max-w-80 truncate text-lg leading-tight opacity-70">{job.clientName}</p>
      </div>
      <button
        type="button"
        onClick={open}
        aria-label={`Open: ${ title }, ${ job.clientName }`}
        className="btn btn-sm border-white/40 bg-transparent font-sans text-white shadow-none hover:bg-white hover:text-black">
          Open
      </button>
      <button
        type="button"
        onClick={onDismiss}
        aria-label={`Dismiss: ${ title }, ${ job.clientName }`}
        className="cursor-pointer font-sans text-base text-white/80 hover:text-white">
          ✕
      </button>
    </div>
  )
}
