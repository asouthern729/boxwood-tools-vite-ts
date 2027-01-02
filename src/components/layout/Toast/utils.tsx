import { toast } from "sonner"

// The look every toast shares, including the job toasts (JobToasts). Inline, since sonner's own
// styles outrank utility classes
export const TOAST_STYLE = {
  background: "#000",
  color: "#fff",
  border: "none",
  // Tailwind rounded-sm
  borderRadius: "0.25rem",
  fontFamily: "var(--font-display)",
  fontSize: "1.5rem",
  letterSpacing: "0.025em",
  lineHeight: 1,
} as const

// "<label> <subject>" toast with the label dimmed, e.g. "Showing Policy Check". Toasts sharing an id
// replace each other instead of queueing.
export const toastLabeled = (label: string, subject: string, id?: string) =>
  toast(<><span className="opacity-70">{label}</span> {subject}</>, { id })

export const toastDeleted = (name: string) => toastLabeled("Deleted", name, "deleted")
