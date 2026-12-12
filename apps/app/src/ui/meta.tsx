import { View, StyleSheet } from 'react-native'
import { Icon, type IconName } from './art/icon.tsx'
import { gap, space } from './tokens.ts'
import { Text } from './text.tsx'

/**
 * One piece of a line of meta: its words, a glyph before them if it has one, and `best` for a
 * personal best, in green beside its trophy (ADR-0033).
 */
export type MetaPiece =
  | string
  | {
      readonly text: string
      readonly icon?: IconName
      /** `danger`: what could not be read, said where it would have been. */
      readonly tone?: 'muted' | 'best' | 'default' | 'danger'
      /** Where a driver reads this piece alone: where a plan is, under its name. */
      readonly testID?: string
    }

/**
 * A line of meta — a date, a duration, a count — as separate pieces with space between them, never
 * strung together with " · " (docs/design/README.md, "Type and copy"). Wraps when the line is full.
 */
export function Meta({
  pieces,
  testID,
}: {
  readonly pieces: readonly MetaPiece[]
  readonly testID?: string | undefined
}): React.JSX.Element {
  return (
    <View style={styles.line} testID={testID}>
      {pieces.map((piece, at) => {
        const {
          text,
          icon,
          tone = 'muted',
          testID: pieceID,
        } = typeof piece === 'string' ? { text: piece } : piece
        return (
          // A line's pieces keep their order: none moves, so its place is who it is.
          // oxlint-disable-next-line react/no-array-index-key
          <View key={at} style={styles.piece}>
            {icon === undefined ? null : (
              <Icon name={icon} size="small" tone={tone === 'best' ? 'best' : 'muted'} />
            )}
            <Text variant="meta" tone={tone === 'default' ? 'default' : tone} testID={pieceID}>
              {text}
            </Text>
          </View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md, rowGap: gap.tight },
  /** A piece longer than its line wraps inside it rather than widening the line. */
  piece: { flexDirection: 'row', alignItems: 'center', gap: space.xs, flexShrink: 1, minWidth: 0 },
})
