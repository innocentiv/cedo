import { usePathname, useRouter } from 'expo-router'
import { useAuth } from '../auth/auth-provider.tsx'
import { SidebarAccount, SidebarName, SideTab } from '../ui/index.ts'

/** The sidebar's head (#29): the product's name, with its mark. */
export function SidebarHead(): React.JSX.Element {
  return <SidebarName name="cedo" />
}

/**
 * The sidebar's foot (#29): Settings — not a tab of its own on a phone, where Today's header has
 * it — then who is signed in, a tap to Settings as well.
 */
export function SidebarFoot(): React.JSX.Element {
  const { me } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
  const toSettings = () => {
    router.push('/settings')
  }
  return (
    <>
      <SideTab
        label="Settings"
        icon="settings"
        isFocused={pathname.startsWith('/settings')}
        onPress={toSettings}
        testID="nav-settings"
      />
      {me === null ? null : (
        <SidebarAccount
          name={me.user.displayName}
          handle={`@${me.user.username}`}
          onPress={toSettings}
        />
      )}
    </>
  )
}
