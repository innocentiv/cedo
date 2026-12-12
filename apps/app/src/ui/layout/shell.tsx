import type { Ref } from 'react'
import { TabSlot, Tabs } from 'expo-router/ui'
import { type PressableProps, StyleSheet, View, type ViewInstance } from 'react-native'
import type { IconName } from '../art/icon.tsx'
import { color } from '../tokens.ts'
import { useLayout } from '../use-layout.ts'
import { DockBelow } from './bottom-inset.ts'

/**
 * The signed-in shell's frame: ONE navigator for both form factors (docs/08-frontend.md). The
 * headless `Tabs` lets the chrome be anything, so the same triggers are the dock on a phone and
 * the sidebar on a wider screen; swapping navigators on a width change would remount every screen.
 * `nav` is the `TabList` — a DIRECT child of `Tabs`, or the navigator finds no screens.
 */
export function ShellFrame({
  nav,
  docked,
}: {
  readonly nav: React.ReactNode
  /** Whether a phone shows its dock here — which then takes the home indicator's inset. */
  readonly docked: boolean
}): React.JSX.Element {
  const layout = useLayout()
  return (
    <DockBelow value={layout === 'phone' && docked}>
      <Tabs
        testID={`shell-${layout}`}
        style={[styles.fill, layout === 'tablet' ? styles.row : styles.column]}
      >
        {nav}
        <TabSlot />
      </Tabs>
    </DockBelow>
  )
}

/** A tab of the dock or the sidebar, as `TabTrigger` hands it its press and its focus. */
export interface TabProps extends PressableProps {
  readonly label: string
  readonly icon: IconName
  /** Given, never derived from the label: a label reworded cannot rename what a test finds. */
  readonly testID: string
  /** Supplied by `TabTrigger` when used with `asChild`. */
  readonly isFocused?: boolean | undefined
  /** A plain prop — React 19 passes `ref` like any other, so no `forwardRef`. */
  readonly ref?: Ref<ViewInstance> | undefined
}

/** A tab the navigator must know, never shown: Settings on a phone, Athletes to someone who coaches no one. */
export function Unshown({
  ref,
}: {
  readonly ref?: Ref<ViewInstance> | undefined
}): React.JSX.Element {
  return <View ref={ref} style={styles.unshown} />
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.bg },
  // Reversed so the dock is declared before the content but painted below it.
  column: { flexDirection: 'column-reverse' },
  row: { flexDirection: 'row' },
  unshown: { display: 'none' },
})
