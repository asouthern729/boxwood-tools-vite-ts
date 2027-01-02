export type PreviewDocument = {
  // The ?doc= key. Must survive a rebuild, or links already shared stop working
  id: string
  filename: string
  title: string
  // Reads naturally in a sentence, e.g. "Acme Corp Policy Check"
  shareName: string
  format?: "docx" | "pdf" | "xlsx"
}

// Everyone's documents, for a page whose list starts on the viewer's own
export type DocumentLookup<T extends PreviewDocument> = {
  documents: T[]
  isSearching: boolean
  isError: boolean
}
