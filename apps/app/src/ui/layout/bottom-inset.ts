import { createContext, useContext } from 'react'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

/**
 * Whether the dock is drawn under the screen: it sits over the home indicator itself (#61), so the
 * screen leaves that inset to it. A pushed screen on a phone has no dock, and keeps the inset clear
 * of its own last line and its footer.
 */
export const DockBelow = createContext(false)

/** The room a screen leaves at its foot for the home indicator: none while the dock takes it. */
export function useBottomInset(): number {
  const { bottom } = useSafeAreaInsets()
  return useContext(DockBelow) ? 0 : bottom
}
