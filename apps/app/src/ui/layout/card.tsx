import { Pressable, StyleSheet, View } from 'react-native'
import { Row } from '../rows/row.tsx'
import { Text } from '../text.tsx'
import { color, radius, space, stroke } from '../tokens.ts'

export interface CardProps {
  readonly children: React.ReactNode
  /** It holds a `List`: its sides padded, its rows running edge to edge between them. */
  readonly list?: boolean
  /** What it holds went wrong: a plan the server would refuse. Ringed in red, never filled. */
  readonly refused?: boolean
  readonly onPress?: (() => void) | undefined
  readonly testID?: string | undefined
}

/** A surface on the floor: radius 20, padded 16 (docs/design/README.md, "Layout"). */
export function Card({
  children,
  list = false,
  refused = false,
  onPress,
  testID,
}: CardProps): React.JSX.Element {
  const look = [styles.card, list ? styles.list : null, refused ? styles.refused : null]
  if (onPress === undefined) {
    return (
      <View testID={testID} style={look}>
        {children}
      </View>
    )
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [look, pressed ? styles.pressed : null]}
    >
      {children}
    </Pressable>
  )
}

export interface ListRowProps {
  readonly title: string
  readonly subtitle?: string | undefined
  /** Short right-hand value — a weight, a count, a date. Never a sentence. */
  readonly trailing?: string | undefined
  readonly onPress?: (() => void) | undefined
  readonly accessory?: React.ReactNode | undefined
  /** The row whose detail is open beside the list, or above it (#26). */
  readonly selected?: boolean | undefined
  readonly testID?: string | undefined
}

/**
 * A row of a list not yet laid out as its screen's mock draws it: `Row`, its subtitle the meta,
 * ruled under. Each screen's phase of the redesign moves its rows to `Row` in a `List`.
 */
export function ListRow({
  title,
  subtitle,
  trailing,
  onPress,
  accessory,
  selected = false,
  testID,
}: ListRowProps): React.JSX.Element {
  return (
    <Row
      title={title}
      meta={subtitle === undefined ? undefined : [subtitle]}
      trail={
        <>
          {trailing === undefined ? null : (
            <Text variant="mono" tone="muted">
              {trailing}
            </Text>
          )}
          {accessory}
        </>
      }
      current={selected}
      ruled
      onPress={onPress}
      testID={testID}
    />
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: color.surface,
    borderRadius: radius.card,
    padding: space.lg,
  },
  list: { paddingVertical: space.xs },
  refused: { borderWidth: stroke.hairline, borderColor: color.danger },
  pressed: { backgroundColor: color.surfaceRaised },
})
