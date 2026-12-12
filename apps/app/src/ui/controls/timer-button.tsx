import { Pressable, StyleSheet, View } from 'react-native'
import { Icon } from '../art/icon.tsx'
import { Text } from '../text.tsx'
import { CONTROL_HEIGHT, REST_BAR, color, fade, radius, space, stroke } from '../tokens.ts'

/**
 * A time running down, as a control (ADR-0033): its glyph, its name and its clock, what a tap adds
 * at the far end, and along its foot a chalk bar of what is still to run — the rest after a set,
 * outlined like any other control, never a coloured plate.
 */
export function TimerButton({
  label,
  clock,
  left,
  adds,
  said,
  onPress,
  testID,
  clockTestID,
}: {
  readonly label: string
  /** `1:58`. */
  readonly clock: string
  /** The share still to run, 0 to 1: the bar's length. */
  readonly left: number
  /** What a tap adds: `30 s`. */
  readonly adds: string
  /** Said aloud in place of what it shows: `Rest, 1:58 left. Add 30 seconds`. */
  readonly said: string
  readonly onPress: () => void
  readonly testID?: string | undefined
  readonly clockTestID?: string | undefined
}): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={said}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [styles.timer, pressed ? styles.pressed : null]}
    >
      <View
        style={[
          styles.bar,
          { width: `${String(Math.round(Math.min(1, Math.max(0, left)) * 100))}%` },
        ]}
      />
      <Icon name="rest-timer" size="inline" />
      <Text variant="button">{label}</Text>
      <Text variant="timer" testID={clockTestID}>
        {clock}
      </Text>
      <View style={styles.adds}>
        <Icon name="add-time" size="small" tone="muted" />
        <Text variant="meta" tone="muted">
          {adds}
        </Text>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  timer: {
    minHeight: CONTROL_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    borderRadius: radius.control,
    borderWidth: stroke.hairline,
    borderColor: color.border,
    overflow: 'hidden',
  },
  bar: { position: 'absolute', left: 0, bottom: 0, height: REST_BAR, backgroundColor: color.text },
  adds: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: space.xs,
  },
  pressed: { opacity: fade.pressed },
})
