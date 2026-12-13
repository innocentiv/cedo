import { Redirect, usePathname } from 'expo-router'
import { TabList, TabTrigger } from 'expo-router/ui'
import {
  Button,
  Dock,
  DockTab,
  FormError,
  Screen,
  ShellFrame,
  SideTab,
  Sidebar,
  Spinner,
  StartButton,
  Text,
  Unshown,
  useLayout,
} from '../../src/ui/index.ts'
import { useAuth } from '../../src/auth/auth-provider.tsx'
import { useSubmit } from '../../src/lib/use-submit.ts'
import { docked, ownsTheApp } from '../../src/lib/shell-place.ts'
import { useShellStart } from '../../src/lib/shell-start.tsx'
import { SidebarFoot, SidebarHead } from '../../src/lib/sidebar.tsx'
import { useAthletes } from '../../src/api/athlete-queries.ts'

/**
 * Signed in, but the server could not be asked who by: no signal, or the server down. The session
 * is kept (src/auth/session.ts), so getting back in is a tap, never a password.
 */
function Unreachable({
  retry,
  signOut,
}: {
  readonly retry: () => Promise<void>
  readonly signOut: () => Promise<void>
}): React.JSX.Element {
  const { submit, busy } = useSubmit()
  return (
    <Screen title="Can’t reach your server" testID="unreachable-screen">
      <Text tone="muted">
        You are still signed in. Try again once you have a signal, or once the server is back.
      </Text>
      <Button
        title="Try again"
        busy={busy}
        onPress={() => {
          void submit(retry)
        }}
        testID="unreachable-retry"
      />
      {/* The way out when the server is gone for good, or moved: ends the session here only. */}
      <Button
        title="Sign out"
        kind="ghost"
        onPress={() => {
          void signOut()
        }}
        testID="unreachable-sign-out"
      />
    </Screen>
  )
}

/**
 * The signed-in shell: one navigator, its tabs the dock on a phone and the sidebar on a wider screen
 * (`ShellFrame`). Settings is a tab the navigator knows but never shows: Today's header has it on a
 * phone, the sidebar's foot on a wider screen. See docs/08-frontend.md.
 */
const TABS = [
  { name: 'today', href: '/today', label: 'Today', icon: 'tab-today' },
  { name: 'workouts', href: '/workouts', label: 'Workouts', icon: 'tab-workouts' },
  { name: 'exercises', href: '/exercises', label: 'Exercises', icon: 'tab-exercises' },
  { name: 'progress', href: '/progress', label: 'Progress', icon: 'tab-progress' },
  { name: 'athletes', href: '/athletes', label: 'Athletes', icon: 'athletes', coaching: true },
  { name: 'settings', href: '/settings', label: 'Settings', icon: 'settings', unshown: true },
] as const

export default function AppLayout(): React.JSX.Element {
  const { status, retry, signOut } = useAuth()
  const tablet = useLayout() === 'tablet'
  const pathname = usePathname()
  const start = useShellStart(status === 'signed-in')
  // Athletes is offered only to a coach (#30): someone with an athlete sharing training with them.
  const coaching = (useAthletes(status === 'signed-in').data?.length ?? 0) > 0

  if (status === 'loading') return <Spinner testID="boot-spinner" />
  if (status === 'signed-out') return <Redirect href="/login" />
  if (status === 'unreachable') return <Unreachable retry={retry} signOut={signOut} />

  const Tab = tablet ? SideTab : DockTab
  // The navigator knows its routes only by their triggers: one for each, shown or not.
  const tabs = TABS.map((tab) => (
    <TabTrigger key={tab.name} name={tab.name} href={tab.href} asChild>
      {'unshown' in tab || ('coaching' in tab && !coaching) ? (
        <Unshown />
      ) : (
        <Tab label={tab.label} icon={tab.icon} testID={`nav-${tab.name}`} />
      )}
    </TabTrigger>
  ))
  const button = (
    <StartButton
      label={start.label}
      clock={start.clock}
      shape={tablet ? 'wide' : 'dock'}
      busy={start.busy}
      onPress={start.onPress}
      testID="shell-start"
    />
  )
  const notice = <FormError message={start.error} testID="shell-start-error" />
  return (
    <ShellFrame
      docked={docked(pathname)}
      nav={
        <TabList asChild>
          {tablet ? (
            <Sidebar
              head={<SidebarHead />}
              start={button}
              notice={notice}
              foot={<SidebarFoot />}
              shown={!ownsTheApp(pathname, start.session)}
            >
              {tabs}
            </Sidebar>
          ) : (
            <Dock start={button} notice={notice} shown={docked(pathname)}>
              {tabs}
            </Dock>
          )}
        </TabList>
      }
    />
  )
}
