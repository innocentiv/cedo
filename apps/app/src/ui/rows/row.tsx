import { Children, Fragment } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { Icon } from '../art/icon.tsx'
import { Meta, type MetaPiece } from '../meta.tsx'
import { Stack } from '../layout/stack.tsx'
import { Text } from '../text.tsx'
import { ROW_BOX, ROW_HEIGHT, ROW_PADDING, color, gap, radius, space, stroke } from '../tokens.ts'

export interface RowProps {
  /** What it is, before its title: an area's tile, an avatar, a glyph. Never text. */
  readonly lead?: React.ReactNode
  readonly title: string
  /** The title's own id, `<row>-name`, where a driver reads a row by its name. */
  readonly nameTestID?: string | undefined
  readonly meta?: readonly MetaPiece[] | undefined
  /** A line of its own under the meta: what keeps it from being done — missing equipment. */
  readonly flag?: MetaPiece | undefined
  /**
   * A line of its own under the meta: a session's personal bests; an entry's rule, and its next
   * target.
   */
  readonly note?: MetaPiece | readonly MetaPiece[] | undefined
  /** After the title: a body map, a value, a chip. */
  readonly trail?: React.ReactNode
  /** It opens another screen: a chevron ends it. Never for a sheet, or a row that expands. */
  readonly opens?: boolean
  /**
   * Chosen among a list's options: a check ends it — or, `counted`, the trail says it already: the
   * order a picker's rows were picked in.
   */
  readonly chosen?: boolean | 'counted'
  /** Open beside its list, on a wide screen: its ground raised. */
  readonly current?: boolean
  /** A rule under it, for a row not yet in a `List` (ADR-0034: the list draws the rules). */
  readonly ruled?: boolean
  /**
   * Boxed on its own, padded all round: a step of the session's day (`plain`, or `ringed` in chalk
   * when it is the one in focus), or a set logged (`lined`).
   */
  readonly box?: 'plain' | 'ringed' | 'lined' | undefined
  readonly onPress?: (() => void) | undefined
  readonly testID?: string | undefined
}

/**
 * The one row (ADR-0034): a lead, a title and its meta, a trail, and a chevron or a check. It pads
 * itself above and below, never at the sides, so its text keeps the container's left edge. The lead
 * renders no text, so a row's first line of text is its title.
 */
export function Row({
  lead,
  title,
  nameTestID,
  meta,
  flag,
  note,
  trail,
  opens = false,
  chosen = false,
  current = false,
  ruled = false,
  box,
  onPress,
  testID,
}: RowProps): React.JSX.Element {
  const content = (
    <>
      {lead}
      <View style={styles.text}>
        <Stack gap="tight">
          <Text variant="rowTitle" numberOfLines={2} testID={nameTestID}>
            {title}
          </Text>
          {meta === undefined || meta.length === 0 ? null : <Meta pieces={meta} />}
          {flag === undefined ? null : <Meta pieces={[flag]} />}
          {note === undefined ? null : <Meta pieces={Array.isArray(note) ? note : [note]} />}
        </Stack>
      </View>
      {trail}
      {chosen === true ? <Icon name="check" size="inline" /> : null}
      {opens ? <Icon name="chevron" size="small" tone="muted" /> : null}
    </>
  )
  const look = [
    styles.row,
    ruled ? styles.ruled : null,
    current ? styles.current : null,
    box === undefined ? null : [styles.box, BOX[box]],
  ]
  if (onPress === undefined) {
    return (
      <View testID={testID} aria-selected={chosen !== false} style={look}>
        {content}
      </View>
    )
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      aria-selected={chosen !== false}
      aria-current={current || box === 'ringed' ? true : undefined}
      onPress={onPress}
      style={({ pressed }) => [look, pressed ? styles.pressed : null]}
    >
      {content}
    </Pressable>
  )
}

const BOX = StyleSheet.create({
  plain: {},
  ringed: { backgroundColor: color.surface, borderColor: color.text },
  lined: { borderWidth: stroke.hairline, borderColor: color.border },
})

/**
 * Rows one under another, a rule between each: never boxed one by one. `spaced` when each is a
 * group of its own rather than a row — what needs attention, by kind: a group's gap either side of
 * the rule, where a row's padding would be.
 */
export function List({
  children,
  spaced = false,
  testID,
}: {
  readonly children: React.ReactNode
  readonly spaced?: boolean
  readonly testID?: string | undefined
}): React.JSX.Element {
  const rows = Children.toArray(children)
  return (
    <View testID={testID} style={spaced ? styles.spaced : null}>
      {rows.map((row, at) => (
        <Fragment key={typeof row === 'object' && 'key' in row ? String(row.key) : String(at)}>
          {at === 0 ? null : <View style={styles.rule} />}
          {row}
        </Fragment>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    minHeight: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: ROW_PADDING,
  },
  ruled: { borderBottomWidth: stroke.hairline, borderBottomColor: color.border },
  /** The title and its lines take what the lead and trail leave, and wrap there: never wider. */
  text: { flex: 1, minWidth: 0 },
  box: {
    paddingVertical: space.sm,
    paddingHorizontal: ROW_BOX.side,
    borderRadius: ROW_BOX.radius,
    borderWidth: stroke.bold,
    borderColor: 'transparent',
  },
  rule: { height: stroke.hairline, backgroundColor: color.border },
  spaced: { gap: gap.group },
  pressed: { backgroundColor: color.surface },
  /**
   * Its ground raised past the text's edge, as the mocks draw it, so the title keeps the list's one
   * left edge: allowed on purpose, with its reason, in `test/ui-style.test.ts`.
   */
  current: {
    backgroundColor: color.surfaceRaised,
    marginHorizontal: -space.md,
    paddingHorizontal: space.md,
    borderRadius: radius.control,
  },
})
