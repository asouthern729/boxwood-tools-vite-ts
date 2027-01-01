import { PAGE_TOP_ID } from "@components/layout/Layout/utils"

// Focus moves up too, so the next Tab starts from the top of the page rather than the footer.
// The reduced-motion rule in index.css doesn't reach scripted scrolling, so check the preference here
export const scrollToTop = () => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches

  document.getElementById(PAGE_TOP_ID)?.focus({ preventScroll: true })
  window.scrollTo({ top: 0, behavior: reduceMotion ? "instant" : "smooth" })
}
