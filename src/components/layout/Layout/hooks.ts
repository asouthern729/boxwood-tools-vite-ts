import { useEffect } from "react"
import { useLocation } from "react-router"
import { useHandleToolName } from "@pages/Tool/hooks"
import { NAV_LINKS, sectionRoot, setLastSection } from "../utils"

// Remembers which section (Commercial, Personal, Benefits) was last opened
export const useRememberSection = () => {
  const { pathname } = useLocation()
  const section = sectionRoot(pathname)

  useEffect(() => {
    if(section) setLastSection(section)
  }, [section])
}

// Names the browser tab after the open tool or section, going back to index.html's title elsewhere
export const usePageTitle = () => {
  const { pathname } = useLocation()
  const toolName = useHandleToolName()
  const section = NAV_LINKS.find(({ to }) => to === sectionRoot(pathname))?.label
  const page = toolName ?? (section && `${ section } Tools`)

  useEffect(() => {
    if(!page) return

    const defaultTitle = document.title
    document.title = `${ page } | Boxwood Insurance Group`
    return () => { document.title = defaultTitle }
  }, [page])
}
