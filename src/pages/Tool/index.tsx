// Components
import ToolContainer from '@components/team/containers/ToolContainer'
import BackToTopButton from '@components/team/utils/BackToTopButton'
import * as Components from './components'

function Tool() {

  return (
    <div className="w-full">
      <Components.ToolHeader />
      <Components.ToolNavLinks />
      <ToolContainer>
        <Components.ToolContent />
      </ToolContainer>
      <BackToTopButton />
    </div>
  )
}

export default Tool