export const FOOTER_EXT_LINKS = [
  { href: "https://mcp.boxwoodins.com/mcp-tools/", label: "MCP Tools" },
  { href: "https://mcp.boxwoodins.com/ams360-sync/", label: "AMS360 Sync" },
  { href: "https://mcp.boxwoodins.com/roadmap/", label: "Roadmap" },
]

export const PAGE_TOP_ID = "page-top"
export const MAIN_CONTENT_ID = "main-content"

// Moves focus without following the #hash, which would add a history entry and lose the open document's state
export const skipToContent = (e: React.MouseEvent) => {
  e.preventDefault()
  const main = document.getElementById(MAIN_CONTENT_ID)
  main?.focus({ preventScroll: true })
  main?.scrollIntoView()
}
