import { useEffect, useRef, useState } from "react"

export const useHandlePdfPreviewModal = (open: boolean, fetchBlob: () => Promise<Blob>) => {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if(open) dialogRef.current?.showModal()
    else dialogRef.current?.close()
  }, [open])

  useEffect(() => {
    if(!open) return

    let cancelled = false
    let objectUrl: string | null = null

    fetchBlob()
      .then((blob) => {
        if(cancelled) return
        // Typed here so the browser always shows it rather than downloading it
        objectUrl = URL.createObjectURL(new Blob([blob], { type: "application/pdf" }))
        setUrl(objectUrl)
      })
      .catch(() => {
        if(!cancelled) setError("Couldn't load this document for preview.")
      })

    return () => {
      cancelled = true
      if(objectUrl) URL.revokeObjectURL(objectUrl)
      setUrl(null)
      setError(null)
    }
  }, [open, fetchBlob])

  return { url, error, dialogRef }
}
