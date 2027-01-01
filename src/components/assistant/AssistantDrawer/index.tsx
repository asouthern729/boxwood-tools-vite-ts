import { createPortal } from "react-dom"
import { AnimatePresence } from "framer-motion"
import { useIsSignedIn } from "@components/layout/LogoutButton/hooks"
import { useAssistant } from "@components/assistant/AssistantContext"
import { useDrawerFocus } from "./hooks"

// Components
import * as Components from "./components"

function AssistantDrawer() {
  const isSignedIn = useIsSignedIn()
  const { open, show, hide, chat, triggerRef } = useAssistant()
  const { launcherRef, panelRef, inputRef } = useDrawerFocus(open, triggerRef)

  if(!isSignedIn) return null

  return (
    <>
      <Components.ReplyStatus isPending={chat.isPending} />
      <AnimatePresence initial={false}>
        {!open && 
          <Components.LauncherButton 
            key="launcher" 
            buttonRef={launcherRef}
            onClick={show} />}
      </AnimatePresence>
      {createPortal(
        <AnimatePresence>
          {open && 
            <Components.Panel 
              key="panel" 
              panelRef={panelRef}
              inputRef={inputRef}
              chat={chat} 
              onClose={hide} />}
        </AnimatePresence>,
        document.body
      )}
    </>
  )
}

export default AssistantDrawer
