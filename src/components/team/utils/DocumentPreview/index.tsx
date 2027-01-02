import { useDocumentBlob, useOpenDocument } from "./hooks"

// Types
import type { ReactNode } from "react"
import type { WorkBook } from "xlsx"
import type { DocumentLookup, PreviewDocument } from "./types"

// Components
import DocxPreviewModal from "@components/team/utils/DocxPreviewModal"
import PdfPreviewModal from "@components/team/utils/PdfPreviewModal"
import XlsxPreviewModal from "@components/team/utils/XlsxPreviewModal"
import FooterMessage from "@components/team/utils/FooterMessage"
import ShareDocumentButtons from "@components/team/utils/ShareDocumentButtons"

type GetFile = (filename: string, preview: boolean) => Promise<Blob>

type DocumentPreviewProps<T extends PreviewDocument> = {
  documents: T[]
  everyone?: DocumentLookup<T>
  getFile: GetFile
  // Draws an Excel document's workbook
  children?: (workbook: WorkBook, doc: T) => ReactNode
}

// A page's one preview modal: whichever document ?doc= names, with buttons to share its link
function DocumentPreview<T extends PreviewDocument>({ documents, everyone, getFile, children }: DocumentPreviewProps<T>) {
  const { doc, closeDocument, missingMessage } = useOpenDocument(documents, everyone)

  if(!doc) return <FooterMessage message={missingMessage} error />

  return (
    <OpenDocument
      key={doc.id}
      doc={doc}
      getFile={getFile}
      onClose={closeDocument}>
        {children}
    </OpenDocument>
  )
}

type OpenDocumentProps<T extends PreviewDocument> = {
  doc: T
  getFile: GetFile
  onClose: () => void
  children?: (workbook: WorkBook, doc: T) => ReactNode
}

const OpenDocument = <T extends PreviewDocument>({ doc, getFile, onClose, children }: OpenDocumentProps<T>) => {
  const fetchBlob = useDocumentBlob(getFile, doc.filename)

  const modalProps = {
    title: doc.title,
    open: true,
    onClose,
    fetchBlob,
    footerActions: <ShareDocumentButtons documentName={doc.shareName} />,
  }

  if(doc.format === "pdf") return <PdfPreviewModal {...modalProps} />
  if(doc.format === "xlsx") return (
    <XlsxPreviewModal {...modalProps}>
      {(workbook) => children?.(workbook, doc)}
    </XlsxPreviewModal>
  )

  return <DocxPreviewModal {...modalProps} />
}

export default DocumentPreview
