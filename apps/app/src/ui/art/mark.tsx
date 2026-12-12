import { StyleSheet, View } from 'react-native'
import { Text } from '../text.tsx'
import { SET_MARK, art, color, radius, stroke } from '../tokens.ts'
import { Icon } from './icon.tsx'

/** Where a set stands: to do, the next, done, a personal best, or done and waiting for a signal. */
export type MarkLook = 'todo' | 'next' | 'done' | 'best' | 'waiting'

/**
 * One set's mark (#24): a disc holding its number — or a warm-up's icon, or a personal best's
 * trophy in green. Done is filled; the next is chalk, ringed; one still to do is let through; one
 * waiting for a signal is dashed. In `ink` on an area's colour, in chalk on the card's ground.
 * Progress only, never a button (#63). Said aloud by `said`.
 */
export function Mark({
  look,
  label,
  warmup,
  ink,
  said,
  testID,
}: {
  readonly look: MarkLook
  readonly label: string
  readonly warmup: boolean
  readonly ink: boolean
  readonly said: string
  readonly testID?: string | undefined
}): React.JSX.Element {
  const ground = ink ? ON_AREA : ON_CARD
  // Chalk on a filled disc, ink on chalk; on a disc let through, what it is drawn on says.
  const written =
    look === 'done' || look === 'best' ? 'default' : look === 'next' || ink ? 'ink' : 'muted'
  return (
    <View accessibilityLabel={said} testID={testID} style={[styles.mark, ground[look]]}>
      {look === 'best' ? (
        <Icon name="personal-best" tone="best" size="small" />
      ) : warmup ? (
        <Icon name="warm-up" tone={written} size="small" />
      ) : (
        <Text variant="mark" tone={written}>
          {label}
        </Text>
      )}
    </View>
  )
}

const ON_AREA = StyleSheet.create({
  todo: { backgroundColor: art.inkWash },
  next: { backgroundColor: color.text, borderColor: art.ink, borderWidth: stroke.bold },
  done: { backgroundColor: art.ink },
  best: { backgroundColor: art.ink },
  waiting: { borderColor: art.ink, borderWidth: stroke.hairline, borderStyle: 'dashed' },
})

const ON_CARD = StyleSheet.create({
  todo: { borderColor: color.border, borderWidth: stroke.hairline },
  next: { backgroundColor: color.text },
  done: { backgroundColor: color.surfaceRaised },
  best: { backgroundColor: color.surfaceRaised },
  waiting: { borderColor: color.textMuted, borderWidth: stroke.hairline, borderStyle: 'dashed' },
})

const styles = StyleSheet.create({
  mark: {
    width: SET_MARK,
    height: SET_MARK,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
