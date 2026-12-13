import { StyleSheet, View } from 'react-native'
import { Icon, type IconName } from '../art/icon.tsx'
import { Meta, type MetaPiece } from '../meta.tsx'
import { Stack } from '../layout/stack.tsx'
import { Text } from '../text.tsx'
import { ICON_SIZES, ROW_HEIGHT, ROW_PADDING, gap, space } from '../tokens.ts'

/**
 * A setting, in a card of them: its glyph, its name and what it does, then what sets it — a choice,
 * a field — under its name, so every line of text keeps one edge. The glyph's place is kept when it
 * has none (sign-up has no glyph of its own), as a row with a glyph lead keeps it in the same card.
 */
export function Setting({
  icon,
  title,
  meta,
  trail,
  children,
  testID,
}: {
  readonly icon?: IconName | undefined
  readonly title: string
  readonly meta?: readonly MetaPiece[] | undefined
  /** After its name: a value read, not set here — the server's version. */
  readonly trail?: React.ReactNode
  /** What sets it, and anything said under it. */
  readonly children?: React.ReactNode
  readonly testID?: string | undefined
}): React.JSX.Element {
  return (
    <View testID={testID} style={styles.setting}>
      <View style={styles.head}>
        <View style={styles.glyph}>
          {icon === undefined ? null : <Icon name={icon} size="inline" />}
        </View>
        <View style={styles.text}>
          <Stack gap="tight">
            <Text variant="rowTitle">{title}</Text>
            {meta === undefined ? null : <Meta pieces={meta} />}
          </Stack>
        </View>
        {trail}
      </View>
      {children === undefined ? null : (
        <View style={styles.under}>
          <Stack gap="label">{children}</Stack>
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  setting: { minHeight: ROW_HEIGHT, paddingVertical: ROW_PADDING, gap: gap.group },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  glyph: { width: ICON_SIZES.inline },
  /** Its name takes what the glyph and trail leave, and wraps there. */
  text: { flex: 1, minWidth: 0 },
  /** Under the name: the glyph's width and the row's gap in, as `Row` sets its title. */
  under: { paddingLeft: ICON_SIZES.inline + space.md },
})
