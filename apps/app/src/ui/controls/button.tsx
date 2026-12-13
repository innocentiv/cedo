import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native'
import { Icon, type IconName } from '../art/icon.tsx'
import { COMPACT_HEIGHT, CONTROL_HEIGHT, color, radius, space, stroke, fade } from '../tokens.ts'
import { Text } from '../text.tsx'

/**
 * What a button is to the screen (docs/design/README.md, "Controls"): `primary`, the one main
 * action, yellow with an ink label; `secondary`, a line round a chalk label; `destructive`, the
 * same with a red label; `ghost`, the label alone.
 */
export type ButtonKind = 'primary' | 'secondary' | 'destructive' | 'ghost'

export interface ButtonProps {
  readonly title: string
  readonly onPress: () => void
  readonly kind?: ButtonKind
  /** A glyph before the label, at the inline size: what the action is, said twice. */
  readonly icon?: IconName | undefined
  readonly disabled?: boolean
  readonly busy?: boolean
  readonly grow?: boolean
  /** `compact` beside other content in a row, a step shorter, still a full control to hit. */
  readonly size?: 'compact' | 'regular'
  /**
   * What it does, said at its far end in numerals — Log's `8 × 60 kg` — its label then starting at
   * the near one.
   */
  readonly value?: string | undefined
  readonly testID?: string | undefined
}

export function Button({
  title,
  onPress,
  kind = 'primary',
  icon,
  disabled = false,
  busy = false,
  grow = false,
  size = 'regular',
  value,
  testID,
}: ButtonProps): React.JSX.Element {
  // Busy implies disabled: a second tap while a mutation is in flight is the easiest way for a
  // user to log the same set twice.
  const inert = disabled || busy
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: inert, busy }}
      disabled={inert}
      hitSlop={size === 'compact' ? COMPACT_SLOP : undefined}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        KIND[kind],
        grow ? styles.grow : null,
        size === 'regular' ? null : styles[size],
        value === undefined ? null : styles.valued,
        pressed ? (kind === 'primary' ? styles.pressedPrimary : styles.pressed) : null,
        inert ? styles.inert : null,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={kind === 'primary' ? color.accentText : color.text} />
      ) : (
        <>
          {icon === undefined ? null : <Icon name={icon} tone={TONE[kind]} size="inline" />}
          <Text
            variant={size === 'compact' ? 'label' : 'button'}
            tone={TONE[kind]}
            numberOfLines={1}
          >
            {title}
          </Text>
          {value === undefined ? null : (
            <View style={styles.value}>
              <Text variant="mono" tone={TONE[kind]} numberOfLines={1}>
                {value}
              </Text>
            </View>
          )}
        </>
      )}
    </Pressable>
  )
}

const COMPACT_SLOP = {
  top: (CONTROL_HEIGHT - COMPACT_HEIGHT) / 2,
  bottom: (CONTROL_HEIGHT - COMPACT_HEIGHT) / 2,
}

const TONE = {
  primary: 'onAccent',
  secondary: 'default',
  destructive: 'danger',
  ghost: 'default',
} as const

const KIND = StyleSheet.create({
  primary: { backgroundColor: color.accent, borderColor: color.accent },
  secondary: { borderColor: color.border },
  destructive: { borderColor: color.border },
  ghost: { borderColor: 'transparent' },
})

const styles = StyleSheet.create({
  base: {
    minHeight: CONTROL_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    borderRadius: radius.control,
    borderWidth: stroke.hairline,
  },
  grow: { flex: 1 },
  compact: { minHeight: COMPACT_HEIGHT, paddingHorizontal: space.md },
  valued: { justifyContent: 'flex-start' },
  value: { flex: 1, alignItems: 'flex-end' },
  pressed: { backgroundColor: color.surfaceRaised },
  pressedPrimary: { opacity: fade.pressed },
  inert: { opacity: fade.inert },
})
