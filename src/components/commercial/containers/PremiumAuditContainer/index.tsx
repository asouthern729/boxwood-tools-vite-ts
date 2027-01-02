import { useState } from 'react'
import { useRowFocus } from '@utils/hooks'
import { usePremiumAuditChat, useAuditFiles, usePremiumAuditManifest } from './hooks'

// Types
import type * as AppTypes from '@context/App/types'

// Components
import FadeIn from '@utils/animations/FadeIn'
import LoadingMsg from '@components/team/utils/LoadingMsg'
import ErrorMsg from '@components/team/utils/ErrorMsg'
import * as Components from './components'

function PremiumAuditContainer() {
  const [scope, setScope] = useState<AppTypes.PremiumAuditScope>("mine")
  const { data: manifest, isLoading, isError } = usePremiumAuditManifest(scope)
  const staged = useAuditFiles()
  const chat = usePremiumAuditChat(staged)
  const focus = useRowFocus(chat.focus)

  return (
    <FadeIn>
      <div className="flex flex-col gap-6">
        <Components.ChatPanel
          chat={chat}
          staged={staged} />

        {isLoading && <LoadingMsg />}
        {isError && <ErrorMsg message="Couldn't load premium audits right now." />}
        {manifest && (
          <Components.AuditList
            manifest={manifest}
            scope={scope}
            onScopeChange={setScope}
            focus={focus} />
        )}
        {manifest && <Components.DocumentPreview manifest={manifest} />}
      </div>
    </FadeIn>
  )
}

export default PremiumAuditContainer
