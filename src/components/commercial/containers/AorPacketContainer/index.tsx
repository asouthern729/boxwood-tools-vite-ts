import { useState } from 'react'
import { useRowFocus } from '@utils/hooks'
import { useAorPacketChat, useAorFiles, useAorPacketManifest } from './hooks'

// Types
import type * as AppTypes from '@context/App/types'

// Components
import FadeIn from '@utils/animations/FadeIn'
import LoadingMsg from '@components/team/utils/LoadingMsg'
import ErrorMsg from '@components/team/utils/ErrorMsg'
import * as Components from './components'

function AorPacketContainer() {
  const [scope, setScope] = useState<AppTypes.AorPacketScope>("mine")
  const { data: manifest, isLoading, isError } = useAorPacketManifest(scope)
  const staged = useAorFiles()
  const chat = useAorPacketChat(staged)
  const focus = useRowFocus(chat.focus)

  return (
    <FadeIn>
      <div className="flex flex-col gap-6">
        <Components.ChatPanel
          chat={chat}
          staged={staged} />

        {isLoading && <LoadingMsg />}
        {isError && <ErrorMsg message="Couldn't load AOR packets right now." />}
        {manifest && (
          <Components.PacketList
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

export default AorPacketContainer
