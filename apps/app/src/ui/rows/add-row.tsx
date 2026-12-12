import { Pressable, StyleSheet } from 'react-native'
import { Icon } from '../art/icon.tsx'
import { Text } from '../text.tsx'
import { ROW_HEIGHT, color, radius, space } from '../tokens.ts'

/** A row that adds one to its list, at the list's foot: its glyph and what it adds, muted. */
export function AddRow({
  title,
  onPress,
  testID,
}: {
  readonly title: string
  readonly onPress: () => void
  readonly testID: string
}): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [styles.row, pressed ? styles.pressed : null]}
    >
      <Icon name="add" tone="muted" />
      <Text variant="label" tone="muted">
        {title}
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: {
    minHeight: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderRadius: radius.control,
  },
  pressed: { backgroundColor: color.surfaceRaised },
})
