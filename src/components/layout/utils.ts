export const NAV_LINKS = [
  { to: "/commercial", label: "Commercial" },
  { to: "/personal", label: "Personal" },
  { to: "/benefits", label: "Benefits" },
]

// The last section visited, kept in localStorage like the list filters, so the home page can send
// signed-in staff straight back to it
const LAST_SECTION_STORAGE_KEY = "boxwood_last_section"
const DEFAULT_SECTION = "/commercial"

// "/benefits/benefits-guide" -> "/benefits"; null outside the nav sections
export const sectionRoot = (pathname: string) =>
  NAV_LINKS.find(({ to }) => pathname === to || pathname.startsWith(`${ to }/`))?.to ?? null

export const getLastSection = () => {
  const stored = localStorage.getItem(LAST_SECTION_STORAGE_KEY)
  return stored && sectionRoot(stored) === stored ? stored : DEFAULT_SECTION
}

export const setLastSection = (section: string) => localStorage.setItem(LAST_SECTION_STORAGE_KEY, section)
