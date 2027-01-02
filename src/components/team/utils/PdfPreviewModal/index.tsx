import { useHandlePdfPreviewModal } from "./hooks"

// Types
import type { ReactNode } from "react"

// Components
import LoadingMsg from "@components/team/utils/LoadingMsg"
import ErrorMsg from "@components/team/utils/ErrorMsg"
import * as PreviewModal from "@components/team/utils/PreviewModal/components"

type PdfPreviewModalProps = {
  title: string
  open: boolean
  onClose: () => void
  fetchBlob: () => Promise<Blob>
  footerActions?: ReactNode
}

// Shows a PDF in the browser's own viewer
function PdfPreviewModal({ title, open, onClose, fetchBlob, footerActions }: PdfPreviewModalProps) {
  const { url, error, dialogRef } = useHandlePdfPreviewModal(open, fetchBlob)

  return (
    <dialog ref={dialogRef} className="modal" onClose={onClose}>
      <div className="modal-box max-h-[90vh] max-w-4xl">
        <h3 className="mb-4 text-lg font-bold">{title}</h3>

        {open && !url && !error && <LoadingMsg />}
        {error && <ErrorMsg message={error} />}
        {url && (
          <iframe
            src={url}
            title={title}
            className="h-[65vh] w-full rounded-box border border-base-300 bg-white" />
        )}

        <PreviewModal.ModalActions>
          {footerActions}
        </PreviewModal.ModalActions>
      </div>
      <PreviewModal.ModalBackdrop />
    </dialog>
  )
}

export default PdfPreviewModal
