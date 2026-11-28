import { useLocation } from "react-router"
import { teamNavDescriptions, sectionOf } from "./utils"

// Components
import SlideInLeft from "@utils/animations/SlideInLeft"
import SlideInRight from "@utils/animations/SlideInRight"

export const useHandleNavBtns = () => {
  const { pathname } = useLocation()

  const team = sectionOf(pathname)
  const descriptions = teamNavDescriptions[team]

  const Animation = team === "commercial" ?
    SlideInLeft :
    SlideInRight

  return { descriptions, Animation }
}
