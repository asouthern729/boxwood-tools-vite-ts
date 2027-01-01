// The reduced-motion rule in index.css doesn't reach scripted scrolling, so check the preference here
export const scrollToTop = () => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches

  window.scrollTo({ top: 0, behavior: reduceMotion ? "instant" : "smooth" })
}
