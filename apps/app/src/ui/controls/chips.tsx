import { Pressable, StyleSheet } from 'react-native'
import { Icon } from '../art/icon.tsx'
import { CHIP_GAP, COMPACT_HEIGHT, color, radius, space, stroke } from '../tokens.ts'
import { Text } from '../text.tsx'

/**
 * One choice of a set, on or off — what the multi-select pickers are built of: muscles, equipment,
 * the equipment checklist. Never a single choice among alternatives: that is `Choice`. Chosen is
 * chalk with ink and a check, as a chosen segment is; not chosen, a line round it.
 */
export function Chip({
  label,
  selected,
  onPress,
  testID,
}: {
  readonly label: string
  readonly selected: boolean
  readonly onPress: () => void
  readonly testID: string
}): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      aria-selected={selected}
      testID={testID}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected ? styles.selected : null,
        pressed && !selected ? styles.pressed : null,
      ]}
    >
      {selected ? <Icon name="check" size="small" tone="ink" /> : null}
      <Text variant="fieldLabel" tone={selected ? 'ink' : 'default'} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  chip: {
    minHeight: COMPACT_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: CHIP_GAP,
    paddingHorizontal: space.md,
    borderRadius: radius.control,
    borderWidth: stroke.hairline,
    borderColor: color.border,
  },
  selected: { backgroundColor: color.text, borderColor: color.text },
  pressed: { backgroundColor: color.surfaceRaised },
})
