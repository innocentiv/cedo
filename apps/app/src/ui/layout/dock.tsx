import type { Ref } from 'react'
import { Pressable, type PressableProps, StyleSheet, View, type ViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon, type IconName } from '../art/icon.tsx'
import { Text } from '../text.tsx'
import { DOCK, DOCK_TAB, HOME_INDICATOR_OVERLAP, color, space, stroke } from '../tokens.ts'

/**
 * The phone's navigation (docs/design/README.md, "Navigation"): the tabs in a bar of their own,
 * the start button beside them, over the home indicator as a native tab bar sits (#61). Shown on a
 * top-level screen only: a pushed screen has its back instead. Its tabs are its children, as a
 * `TabList` finds them; anything else it draws is a prop.
 */
export function Dock({
  children,
  start,
  notice,
  shown,
}: {
  readonly children: React.ReactNode
  readonly start: React.ReactNode
  /** Said over the dock: why the start button did not start. */
  readonly notice?: React.ReactNode
  readonly shown: boolean
}): React.JSX.Element {
  const insets = useSafeAreaInsets()
  return (
    <View
      testID="dock"
      style={[
        styles.dock,
        // Clear of the indicator still, and never less than a dock with no inset under it at all.
        { paddingBottom: Math.max(space.sm, insets.bottom - HOME_INDICATOR_OVERLAP) },
        shown ? null : styles.unshown,
      ]}
    >
      {notice}
      <View style={styles.line}>
        <View style={styles.bar}>{children}</View>
        {start}
      </View>
    </View>
  )
}

export interface TabProps extends PressableProps {
  readonly label: string
  readonly icon: IconName
  /** Supplied by `TabTrigger` when used with `asChild`. */
  readonly isFocused?: boolean | undefined
  /** A plain prop — React 19 passes `ref` like any other, so no `forwardRef`. */
  readonly ref?: Ref<ViewInstance> | undefined
}

/** One tab of the dock: its glyph, yellow while it is the one you are on, and its word under it. */
export function DockTab({
  label,
  icon,
  isFocused = false,
  ref,
  ...rest
}: TabProps): React.JSX.Element {
  return (
    <Pressable
      {...rest}
      ref={ref}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      testID={`nav-${label.toLowerCase()}`}
      style={styles.tab}
    >
      <Icon name={icon} tone={isFocused ? 'accent' : 'muted'} />
      <Text variant="tab" tone={isFocused ? 'default' : 'muted'} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  )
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
  dock: {
    paddingTop: DOCK.top,
    paddingHorizontal: DOCK.side,
    gap: space.sm,
    backgroundColor: color.bg,
  },
  line: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  bar: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    padding: DOCK.inset,
    borderRadius: DOCK.radius,
    borderWidth: stroke.hairline,
    borderColor: color.border,
    backgroundColor: color.dock,
  },
  tab: {
    flex: 1,
    minWidth: 0,
    height: DOCK_TAB.height,
    borderRadius: DOCK_TAB.radius,
    alignItems: 'center',
    justifyContent: 'center',
    gap: DOCK_TAB.gap,
  },
  unshown: { display: 'none' },
})
