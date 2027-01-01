import { scrollToTop } from "./utils"

function BackToTopButton() {
  return (
    <button
      type="button"
      onClick={scrollToTop}
      className="btn btn-outline btn-primary mx-auto mb-10 flex rounded-xs">
        Back To Top
    </button>
  )
}

export default BackToTopButton
