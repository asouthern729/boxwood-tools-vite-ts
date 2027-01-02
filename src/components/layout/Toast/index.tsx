import { useEffect, useRef } from "react"
import { Toaster } from "sonner"
import { TOAST_STYLE, toastLabeled } from "./utils"
import { useHandleToolName } from "@pages/Tool/hooks"

// App-wide toasts (sonner): bottom-left, black with white Teko text, 2s. Call `toast("...")` from
// "sonner" anywhere to show one.
function Toasts() {
  return (
    <>
      <Toaster
        position="bottom-left"
        duration={2000}
        visibleToasts={1}
        toastOptions={{
          style: {
            ...TOAST_STYLE,
            width: "auto",
            whiteSpace: "nowrap",
            paddingBlock: "0.75rem 0.5rem",
          },
        }}
      />
      <ToolChangeToast />
    </>
  )
}

// Toasts the tool's name whenever the user moves to a different tool page (not on first load)
const ToolChangeToast = () => {
  const toolName = useHandleToolName()
  const previous = useRef(toolName)

  useEffect(() => {
    if(toolName && toolName !== previous.current) toastLabeled("Showing", toolName, "tool-change")
    previous.current = toolName
  }, [toolName])

  return null
}

export default Toasts
