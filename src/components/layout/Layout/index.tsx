import { Outlet } from "react-router"
import { useRememberSection, usePageTitle } from './hooks'
import { MAIN_CONTENT_ID } from './utils'

// Components
import * as Components from './components'
import Nav from '../Nav'
import LogoutButton from '../LogoutButton'
import LoginButton from '../LoginButton'
import AssistantDrawer from '@components/assistant/AssistantDrawer'
import { AssistantProvider } from '@components/assistant/AssistantContext'
import Toasts from '../Toast'
import JobToasts from '../JobToasts'

function Layout() {
  useRememberSection()
  usePageTitle()

  return (
    <AssistantProvider>
      <div className="relative flex flex-col w-full min-h-screen lg:h-full">
        <Components.PageTop />
        <Components.SkipLink />
        <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
          <AssistantDrawer />
          <LogoutButton />
          <LoginButton />
        </div>
        <Components.Header />
        <Nav />
        <main id={MAIN_CONTENT_ID} tabIndex={-1} className="outline-none flex flex-col lg:flex-1">
          <div className="relative m-auto w-full px-4 lg:h-full lg:flex-1 xl:px-0 xl:w-[90%] 2xl:w-[80%]">
            <Outlet />
          </div>
        </main>
        <Components.FooterMessageSlot />
        <Components.Footer />
      </div>
      <Toasts />
      <JobToasts />
    </AssistantProvider>
  )
}

export default Layout
