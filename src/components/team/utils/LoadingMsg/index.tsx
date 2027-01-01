import { useDelayedAnnouncement } from "./hooks"

function LoadingMsg() {
  const announcement = useDelayedAnnouncement("Loading…")

  return (
    <div className="relative py-8 text-center text-base-content/70">
      <p aria-hidden>Loading&hellip;</p>
      <span role="status" className="sr-only">{announcement}</span>
    </div>
  )
}

export default LoadingMsg
