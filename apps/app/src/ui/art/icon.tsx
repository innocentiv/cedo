import { Pressable, StyleSheet, View } from 'react-native'
import Svg from 'react-native-svg'
import { ArtShape } from './art.tsx'
import { ICONS } from './icons.generated.ts'
import {
  CONTROL_HEIGHT,
  ICON_BUTTON,
  ICON_SIZES,
  art,
  color,
  fade,
  radius,
  stroke,
} from '../tokens.ts'

/**
 * An icon of the set (`assets/design/icons/`), by the one meaning `manifest.json` gives its name:
 * solid shapes in the colour of the text beside it, a part tinted. A name the set lacks fails `tsc`;
 * a meaning it lacks is drawn into the set first, never borrowed (docs/design/README.md, "Icons").
 */
export type IconName = keyof typeof ICONS

/** Every icon of the set, in the manifest's order: what `/kit` shows. */
export const ICON_NAMES: readonly IconName[] = Object.keys(ICONS).filter(
  (name): name is IconName => name in ICONS,
)

const TINT = {
  default: color.text,
  muted: color.textMuted,
  onAccent: color.accentText,
  ink: color.accentText,
  accent: color.accent,
  danger: color.danger,
  best: color.best,
} as const

/**
 * A glyph's size: `regular` in headers, buttons and the dock; `inline` with body text and in
 * menus; `small` in meta lines and chips (docs/design/README.md, "Icons").
 */
type IconSize = keyof typeof ICON_SIZES

export function Icon({
  name,
  tone = 'default',
  size = 'regular',
  said,
}: {
  readonly name: IconName
  readonly tone?: keyof typeof TINT
  readonly size?: IconSize
  /** What it means, said aloud, where the glyph alone says it: a set's trophy. */
  readonly said?: string | undefined
}): React.JSX.Element {
  const glyph = (
    <Svg width={ICON_SIZES[size]} height={ICON_SIZES[size]} viewBox="0 0 24 24" color={TINT[tone]}>
      <ArtShape node={ICONS[name]} />
    </Svg>
  )
  return said === undefined ? (
    glyph
  ) : (
    <View role="img" aria-label={said}>
      {glyph}
    </View>
  )
}

/**
 * A secondary action as a glyph alone — close, undo, back, more, the steppers' minus and plus — so
 * it stays out of the way of what the screen is for. Said aloud by its `label`. A 44 square with a
 * line round it, flat, its glyph in chalk, or red for one that removes (docs/design/README.md,
 * "Controls"). `small` beside a line of meta — pinning, a transfer — is the glyph alone, at the
 * meta's size, its touch area made a full control around it. `busy` while what it did is still in
 * flight, inert, so a second tap does not undo the first. `ink` on an area's colour: its glyph and
 * line in the floor's colour.
 */
export function IconButton({
  name,
  label,
  onPress,
  size = 'regular',
  tone = 'default',
  ink = false,
  busy = false,
  testID,
}: {
  readonly name: IconName
  readonly label: string
  readonly onPress: () => void
  readonly size?: 'regular' | 'small'
  readonly tone?: keyof typeof TINT
  readonly ink?: boolean
  readonly busy?: boolean
  readonly testID?: string | undefined
}): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: busy, busy }}
      disabled={busy}
      onPress={onPress}
      hitSlop={size === 'small' ? SMALL_SLOP : undefined}
      testID={testID}
      style={({ pressed }) => [
        size === 'small' ? styles.small : styles.boxed,
        ink ? styles.inkLine : null,
        pressed ? (ink ? styles.inkPressed : styles.pressed) : null,
        busy ? styles.busy : null,
      ]}
    >
      <Icon name={name} tone={ink ? 'ink' : tone} size={size} />
    </Pressable>
  )
}

/** A small glyph's box: its glyph and as much again; the slop makes it a full control to hit. */
const SMALL_BOX = ICON_SIZES.small * 2
const SMALL_REACH = (CONTROL_HEIGHT - SMALL_BOX) / 2
const SMALL_SLOP = { top: SMALL_REACH, bottom: SMALL_REACH, left: SMALL_REACH, right: SMALL_REACH }

const styles = StyleSheet.create({
  boxed: {
    width: ICON_BUTTON,
    height: ICON_BUTTON,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.control,
    borderWidth: stroke.hairline,
    borderColor: color.border,
  },
  small: { width: SMALL_BOX, height: SMALL_BOX, alignItems: 'center', justifyContent: 'center' },
  pressed: { backgroundColor: color.surfaceRaised },
  inkLine: { borderColor: art.inkLine },
  inkPressed: { backgroundColor: art.inkWash },
  busy: { opacity: fade.inert },
})
