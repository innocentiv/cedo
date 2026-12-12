import { ActivityIndicator, Pressable, StyleSheet } from 'react-native'
import { Icon, type IconName } from '../art/icon.tsx'
import {
  COMPACT_HEIGHT,
  CONTROL_HEIGHT,
  LOG_CONTROL_HEIGHT,
  color,
  radius,
  space,
  stroke,
  fade,
} from '../tokens.ts'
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
  /**
   * `compact` beside other content in a row — +30 s on the rest — a step shorter, still a full
   * control to hit. `large` where a set is logged: a thumb, between sets, without looking.
   */
  readonly size?: 'compact' | 'regular' | 'large'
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
  large: { minHeight: LOG_CONTROL_HEIGHT },
  pressed: { backgroundColor: color.surfaceRaised },
  pressedPrimary: { opacity: fade.pressed },
  inert: { opacity: fade.inert },
})
