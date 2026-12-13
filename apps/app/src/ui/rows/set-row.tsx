import { Pressable, StyleSheet, View } from 'react-native'
import { Icon } from '../art/icon.tsx'
import { Stack } from '../layout/stack.tsx'
import { Text } from '../text.tsx'
import { ROW_BOX, SET_ROW, color, space, stroke } from '../tokens.ts'

/**
 * A set as a finished session lists it (#25): which it was — a warm-up by its icon — what was done,
 * large, its reserve at the far end, and a personal best's trophy. Tapped, it opens to be fixed,
 * ringed in chalk while it is.
 */
export function SetRow({
  label,
  warmup,
  effort,
  rest,
  best,
  open,
  onPress,
  testID,
}: {
  readonly label: string
  readonly warmup: boolean
  readonly effort: string
  /** After the effort, muted: its reserve. */
  readonly rest: readonly string[]
  readonly best: boolean
  readonly open: boolean
  readonly onPress?: (() => void) | undefined
  readonly testID: string
}): React.JSX.Element {
  const content = (
    <>
      <View style={styles.label}>
        <Stack direction="row" align="center" gap="tight">
          {warmup ? <Icon name="warm-up" size="small" tone="muted" /> : null}
          <Text variant="meta" tone="muted">
            {label}
          </Text>
        </Stack>
      </View>
      <Stack grow>
        <Text variant="rowTitle">{effort}</Text>
      </Stack>
      {rest.map((piece) => (
        <Text key={piece} variant="meta" tone="muted">
          {piece}
        </Text>
      ))}
      {best ? <Icon name="personal-best" tone="best" size="inline" said="A personal best" /> : null}
    </>
  )
  const look = [styles.row, open ? styles.open : null]
  if (onPress === undefined) {
    return (
      <View testID={testID} style={look}>
        {content}
      </View>
    )
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      aria-expanded={open}
      onPress={onPress}
      style={({ pressed }) => [look, pressed ? styles.pressed : null]}
    >
      {content}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    paddingHorizontal: ROW_BOX.side,
    borderRadius: ROW_BOX.radius,
    borderWidth: stroke.hairline,
    borderColor: color.border,
  },
  label: { width: SET_ROW.label },
  /** Ringed bolder, its padding taken in by the difference: nothing in it moves. */
  open: {
    borderWidth: stroke.bold,
    borderColor: color.text,
    backgroundColor: color.surface,
    paddingVertical: space.md - (stroke.bold - stroke.hairline),
    paddingHorizontal: ROW_BOX.side - (stroke.bold - stroke.hairline),
  },
  pressed: { backgroundColor: color.surface },
})
