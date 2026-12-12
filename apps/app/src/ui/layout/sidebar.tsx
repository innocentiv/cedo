import { Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { BrandHeading } from '../art/brand.tsx'
import { Icon } from '../art/icon.tsx'
import type { TabProps } from './dock.tsx'
import { Text } from '../text.tsx'
import { AVATAR, SIDEBAR, color, gap, radius, space, stroke } from '../tokens.ts'

/**
 * The navigation on a wider screen (#29, docs/design/README.md, "Navigation"): the product's name,
 * the start button, the tabs, and at its foot Settings and who is signed in. Its tabs are its
 * children, as a `TabList` finds them; the rest are props. Not shown while a session has the app
 * to itself.
 */
export function Sidebar({
  head,
  start,
  notice,
  foot,
  children,
  shown,
}: {
  readonly head: React.ReactNode
  readonly start: React.ReactNode
  readonly notice?: React.ReactNode
  readonly foot: React.ReactNode
  readonly children: React.ReactNode
  readonly shown: boolean
}): React.JSX.Element {
  const insets = useSafeAreaInsets()
  return (
    <View
      testID="sidebar"
      style={[
        styles.sidebar,
        {
          paddingTop: insets.top + SIDEBAR.padding,
          paddingBottom: insets.bottom + SIDEBAR.padding,
        },
        shown ? null : styles.unshown,
      ]}
    >
      {head}
      <View style={styles.start}>
        {start}
        {notice}
      </View>
      <View style={styles.tabs}>{children}</View>
      <View style={styles.foot}>{foot}</View>
    </View>
  )
}

/** One tab of the sidebar: its glyph, yellow while you are on it, and its word, on a raised ground. */
export function SideTab({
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
      style={({ pressed }) => [
        styles.tab,
        isFocused ? styles.focused : null,
        pressed && !isFocused ? styles.focused : null,
      ]}
    >
      <Icon name={icon} tone={isFocused ? 'accent' : 'muted'} />
      <Text variant="sideTab" tone={isFocused ? 'default' : 'muted'} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  )
}

/** The product's name and its mark, at the head of the sidebar (#29, #61). */
export function SidebarName({ name }: { readonly name: string }): React.JSX.Element {
  return (
    <View style={styles.name}>
      <BrandHeading text={name} testID="sidebar-name" />
    </View>
  )
}

/** Who is signed in, under a line at the sidebar's foot (#29): their initial, name and handle. */
export function SidebarAccount({
  name,
  handle,
  onPress,
}: {
  readonly name: string
  readonly handle: string
  readonly onPress: () => void
}): React.JSX.Element {
  return (
    <View style={styles.account}>
      <View style={styles.rule} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${name}, settings`}
        onPress={onPress}
        testID="sidebar-account"
        style={styles.who}
      >
        <View style={styles.avatar}>
          <Text variant="initial">{name.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={styles.names}>
          <Text variant="label" numberOfLines={1}>
            {name}
          </Text>
          <Text variant="fieldLabel" tone="muted" numberOfLines={1}>
            {handle}
          </Text>
        </View>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  sidebar: {
    width: SIDEBAR.width,
    paddingHorizontal: SIDEBAR.side,
    gap: gap.section,
    borderRightWidth: stroke.hairline,
    borderRightColor: color.border,
  },
  start: { gap: gap.label },
  tabs: { gap: space.xs },
  foot: { flex: 1, justifyContent: 'flex-end', gap: space.xs },
  tab: {
    height: SIDEBAR.tabHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.md,
    borderRadius: radius.control,
  },
  focused: { backgroundColor: color.surface },
  name: { paddingHorizontal: space.sm },
  account: { gap: gap.group },
  rule: { height: stroke.hairline, backgroundColor: color.border },
  who: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.sm },
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  names: { flex: 1, minWidth: 0 },
  unshown: { display: 'none' },
})
