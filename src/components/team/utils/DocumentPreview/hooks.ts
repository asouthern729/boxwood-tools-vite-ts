import { useCallback } from "react"
import { useDocumentParam, useMissingDocumentNotice } from "@utils/hooks"

// Types
import type { DocumentLookup, PreviewDocument } from "./types"

// Whether ?doc= names a document that isn't in the list on screen, so everyone's should be checked.
// A shared link usually opens a colleague's document, which the viewer's own list doesn't have.
export const useNeedsLookup = (documents: PreviewDocument[]) => {
  const { docId } = useDocumentParam()
  return docId !== null && !documents.some((doc) => doc.id === docId)
}

export const useOpenDocument = <T extends PreviewDocument>(documents: T[], everyone?: DocumentLookup<T>) => {
  const { docId, closeDocument } = useDocumentParam()
  const doc = docId === null ?
    undefined :
    [...documents, ...(everyone?.documents ?? [])].find(({ id }) => id === docId)

  // Nothing is missing until the lookup has answered
  const settledId = !doc && everyone?.isSearching ? null : docId
  const missingMessage = useMissingDocumentNotice(settledId, !!doc, closeDocument,
    everyone?.isError ? "Couldn't load that document right now." : undefined)

  return { doc, closeDocument, missingMessage }
}

export const useDocumentBlob = (getFile: (filename: string, preview: boolean) => Promise<Blob>, filename: string) =>
  useCallback(() => getFile(filename, true), [getFile, filename])
