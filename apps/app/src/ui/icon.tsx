import { Pressable, StyleSheet } from 'react-native'
import Svg from 'react-native-svg'
import { ArtShape } from './art/art.tsx'
import { ICONS } from './art/icons.generated.ts'
import { CONTROL_HEIGHT, ICON_SIZE, LOG_CONTROL_HEIGHT, color, radius } from './tokens.ts'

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
  accent: color.accent,
} as const

/** A glyph's size: a control's, or `small` beside a line of caption text — a list filter's (#52). */
const SIZE = { regular: ICON_SIZE, small: 16 } as const

export function Icon({
  name,
  tone = 'default',
  size = 'regular',
}: {
  readonly name: IconName
  readonly tone?: keyof typeof TINT
  readonly size?: keyof typeof SIZE
}): React.JSX.Element {
  return (
    <Svg width={SIZE[size]} height={SIZE[size]} viewBox="0 0 24 24" color={TINT[tone]}>
      <ArtShape node={ICONS[name]} />
    </Svg>
  )
}

/**
 * A secondary action as a glyph alone — close, undo, remove, back, how to — so it stays out of the way of
 * what the screen is for. Said aloud by its `label`. Its touch area is a full control; `edge` pulls
 * that area out past the content's edge, so the glyph itself lines up with the text beside it.
 * `raised` sits on a disc, for a control used every set: the logger's − and +. `small` beside a
 * line of caption text — pinning, a transfer — a smaller glyph in a smaller box, its touch area
 * made whole again around it. `busy` while what it did is still in flight, inert, so a second tap
 * does not undo the first.
 */
export function IconButton({
  name,
  label,
  onPress,
  edge,
  raised = false,
  size = 'regular',
  tone = 'muted',
  busy = false,
  testID,
}: {
  readonly name: IconName
  readonly label: string
  readonly onPress: () => void
  readonly edge?: 'start' | 'end' | undefined
  readonly raised?: boolean
  readonly size?: keyof typeof SIZE
  readonly tone?: keyof typeof TINT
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
        raised ? styles.raised : styles.plain,
        size === 'small' ? styles.small : null,
        edge === 'start' ? (size === 'small' ? styles.smallStart : styles.start) : null,
        edge === 'end' ? (size === 'small' ? styles.smallEnd : styles.end) : null,
        pressed ? styles.pressed : null,
      ]}
    >
      <Icon name={name} tone={raised ? 'default' : tone} size={size} />
    </Pressable>
  )
}

/** How far a plain glyph sits inside its touch area: what `edge` takes back. */
const INSET = (CONTROL_HEIGHT - ICON_SIZE) / 2

/** A small glyph's box: its glyph and as much again; the slop makes it a full control to hit. */
const SMALL_BOX = SIZE.small * 2
const SMALL_INSET = (SMALL_BOX - SIZE.small) / 2
const SMALL_REACH = (CONTROL_HEIGHT - SMALL_BOX) / 2
const SMALL_SLOP = { top: SMALL_REACH, bottom: SMALL_REACH, left: SMALL_REACH, right: SMALL_REACH }

const styles = StyleSheet.create({
  plain: {
    width: CONTROL_HEIGHT,
    height: CONTROL_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
  },
  raised: {
    width: LOG_CONTROL_HEIGHT,
    height: LOG_CONTROL_HEIGHT,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  small: { width: SMALL_BOX, height: SMALL_BOX },
  start: { marginLeft: -INSET },
  end: { marginRight: -INSET },
  smallStart: { marginLeft: -SMALL_INSET },
  smallEnd: { marginRight: -SMALL_INSET },
  pressed: { opacity: 0.6 },
})
