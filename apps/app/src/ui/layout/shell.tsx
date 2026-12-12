import { TabSlot, Tabs } from 'expo-router/ui'
import { StyleSheet } from 'react-native'
import { color } from '../tokens.ts'

/**
 * The signed-in shell's frame: ONE navigator for both form factors (docs/08-frontend.md). The
 * headless `Tabs` lets the chrome be anything, so the same triggers are the dock on a phone and
 * the sidebar on a wider screen; swapping navigators on a width change would remount every screen.
 * `nav` is the `TabList` — a DIRECT child of `Tabs`, or the navigator finds no screens.
 */
export function ShellFrame({
  layout,
  nav,
}: {
  readonly layout: 'phone' | 'tablet'
  readonly nav: React.ReactNode
}): React.JSX.Element {
  return (
    <Tabs
      testID={`shell-${layout}`}
      style={[styles.fill, layout === 'tablet' ? styles.row : styles.column]}
    >
      {nav}
      <TabSlot />
    </Tabs>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.bg },
  // Reversed so the dock is declared before the content but painted below it.
  column: { flexDirection: 'column-reverse' },
  row: { flexDirection: 'row' },
})
