import { Outlet } from "react-router"
import { useSetTheme } from "@utils/hooks"

function Benefits() {
  useSetTheme("boxwood")

  return (
    <Outlet />
  )
}

export default Benefits
