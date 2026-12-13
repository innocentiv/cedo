import { Pressable, StyleSheet, View } from 'react-native'
import { Icon, type IconName } from '../art/icon.tsx'
import { CHIP_GAP, COMPACT_HEIGHT, color, radius, space, stroke } from '../tokens.ts'
import { Text } from '../text.tsx'

/**
 * One choice of a set, on or off — what the multi-select pickers are built of: muscles, equipment,
 * the equipment checklist. Never a single choice among alternatives: that is `Choice`. Chosen is
 * chalk with ink and a check, as a chosen segment is; not chosen, a line round it. Without
 * `onPress`, a tag: one of a set read, not chosen — what an exercise needs.
 */
export function Chip({
  label,
  selected,
  icon,
  onPress,
  testID,
}: {
  readonly label: string
  readonly selected: boolean
  /** Before its label while not chosen: what a tap does, where it adds — a shortcut's plus. */
  readonly icon?: IconName | undefined
  readonly onPress?: (() => void) | undefined
  readonly testID?: string | undefined
}): React.JSX.Element {
  const text = (
    <Text variant="fieldLabel" tone={selected ? 'ink' : 'default'} numberOfLines={1}>
      {label}
    </Text>
  )
  if (onPress === undefined) {
    return (
      <View testID={testID} style={[styles.chip, selected ? styles.selected : null]}>
        {text}
      </View>
    )
  }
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
      {selected ? (
        <Icon name="check" size="small" tone="ink" />
      ) : icon === undefined ? null : (
        <Icon name={icon} size="small" />
      )}
      {text}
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
