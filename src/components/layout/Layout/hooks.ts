import { useEffect } from "react"
import { useLocation } from "react-router"
import { sectionRoot, setLastSection } from "../utils"

// Remembers which section (Commercial, Personal, Benefits) was last opened
export const useRememberSection = () => {
  const { pathname } = useLocation()
  const section = sectionRoot(pathname)

  useEffect(() => {
    if(section) setLastSection(section)
  }, [section])
}
