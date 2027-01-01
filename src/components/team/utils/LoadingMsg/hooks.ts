import { useEffect, useState } from "react"

const ANNOUNCE_DELAY_MS = 300

// Screen readers only announce changes to a status region that's already on the page, so the text goes
// in shortly after mount. The delay also keeps quick loads quiet.
export const useDelayedAnnouncement = (text: string) => {
  const [announcement, setAnnouncement] = useState("")

  useEffect(() => {
    const timeout = setTimeout(() => setAnnouncement(text), ANNOUNCE_DELAY_MS)
    return () => clearTimeout(timeout)
  }, [text])

  return announcement
}
