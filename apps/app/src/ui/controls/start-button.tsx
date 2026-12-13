import { Pressable, StyleSheet, View } from 'react-native'
import { Icon } from '../art/icon.tsx'
import { Text } from '../text.tsx'
import { CONTROL_HEIGHT, DOCK, color, fade, radius, space } from '../tokens.ts'

/**
 * The start button (docs/design/README.md, "Navigation"): what to train next, one tap from any
 * top-level screen — the next day, or the session already running. Yellow, as the one main action
 * is. Square beside the dock's tabs, saying itself aloud; across the sidebar, in words, with the
 * running session's clock.
 */
export function StartButton({
  label,
  clock,
  shape,
  busy = false,
  onPress,
  testID,
}: {
  readonly label: string
  /** How long the session running has been running, beside its words in the sidebar. */
  readonly clock?: React.ReactNode
  readonly shape: 'dock' | 'wide'
  readonly busy?: boolean
  readonly onPress: () => void
  readonly testID: string
}): React.JSX.Element {
  const running = clock !== null && clock !== undefined
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-busy={busy}
      disabled={busy}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        shape === 'dock' ? styles.dock : styles.wide,
        pressed || busy ? styles.pressed : null,
      ]}
    >
      {shape === 'dock' ? (
        <Icon name="start" tone="onAccent" />
      ) : (
        <>
          {/* Resuming, the clock says it is running: the words need the room more than a glyph. */}
          {running ? null : <Icon name="start" size="inline" tone="onAccent" />}
          {/* Beside a clock the words take the room left and the clock sits at the end; alone, they
              are centred with the glyph, as a button's are. */}
          <View style={running ? styles.words : styles.alone}>
            <Text variant="button" tone="onAccent" numberOfLines={1}>
              {label}
            </Text>
          </View>
          {clock}
        </>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  dock: {
    width: DOCK.start,
    height: DOCK.start,
    borderRadius: DOCK.radius,
    backgroundColor: color.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wide: {
    height: CONTROL_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    borderRadius: radius.control,
    backgroundColor: color.accent,
  },
  words: { flex: 1, minWidth: 0 },
  alone: { flexShrink: 1, minWidth: 0 },
  pressed: { opacity: fade.pressed },
})
