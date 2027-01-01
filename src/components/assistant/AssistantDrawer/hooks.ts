import { useEffect, useRef, useState } from "react"

const OPEN_KEY = "boxwood_assistant_open"

// Open/closed state for the drawer, kept per tab (sessionStorage, like the chat history will be)
// so it stays open across route changes and reloads. Escape closes it.
export const useAssistantDrawer = () => {
  const [open, setOpen] = useState(() => {
    try { return sessionStorage.getItem(OPEN_KEY) === "1" } catch { return false }
  })

  // What had focus when the drawer was opened, so closing it can hand focus back
  const triggerRef = useRef<Element | null>(null)

  useEffect(() => {
    try { sessionStorage.setItem(OPEN_KEY, open ? "1" : "0") } catch { /* storage blocked: state just won't persist */ }
  }, [open])

  useEffect(() => {
    if(!open) return
    const onKey = (e: KeyboardEvent) => { if(e.key === "Escape") setOpen(false) }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open])

  const show = () => {
    if(!open) triggerRef.current = document.activeElement
    setOpen(true)
  }

  return { open, show, hide: () => setOpen(false), triggerRef }
}

// Moves focus into the drawer when it opens, and back to whatever opened it when it closes. A drawer
// restored open by a reload leaves focus alone.
export const useDrawerFocus = (open: boolean, triggerRef: React.RefObject<Element | null>) => {
  const launcherRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const wasOpen = useRef(open)

  useEffect(() => {
    if(wasOpen.current === open) return
    wasOpen.current = open

    if(open) {
      inputRef.current?.focus({ preventScroll: true })
      return
    }

    // The drawer isn't modal: if the user has moved on to the page behind it, leave them there
    const active = document.activeElement
    if(active !== document.body && !panelRef.current?.contains(active)) return

    // The launcher is replaced each time it's shown, and the trigger may be disabled or gone by now
    const trigger = triggerRef.current
    if(trigger instanceof HTMLElement && trigger !== document.body) trigger.focus({ preventScroll: true })
    if(trigger === document.body || document.activeElement !== trigger) launcherRef.current?.focus({ preventScroll: true })
  }, [open, triggerRef])

  return { launcherRef, panelRef, inputRef }
}
