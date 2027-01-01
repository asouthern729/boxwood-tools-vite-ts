import { scrollToTop } from "./utils"

function BackToTopButton() {
  return (
    <button
      type="button"
      onClick={scrollToTop}
      className="btn btn-ghost btn-sm mx-auto mb-10 flex rounded-none border-0 border-b border-b-primary text-primary">
        Back To Top
    </button>
  )
}

export default BackToTopButton
