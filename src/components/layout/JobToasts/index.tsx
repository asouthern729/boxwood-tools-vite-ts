import { Toaster } from "sonner"
import { useJobToasts } from "./hooks"
import { JOB_TOASTER_ID } from "./utils"

// Sits above the app's short toasts, which would otherwise cover these
const OFFSET = { bottom: "5.5rem" }

// Tells staff a background job finished, wherever they are in the app. Each stays until opened or dismissed
function JobToasts() {
  useJobToasts()

  return (
    <Toaster
      id={JOB_TOASTER_ID}
      position="bottom-left"
      expand
      visibleToasts={4}
      offset={OFFSET}
      mobileOffset={OFFSET} />
  )
}

export default JobToasts
