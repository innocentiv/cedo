import { Pressable, StyleSheet, View } from 'react-native'
import { Stack } from './stack.tsx'
import { Text } from '../text.tsx'
import { color, radius, space, stroke } from '../tokens.ts'

export interface CardProps {
  readonly children: React.ReactNode
  /** Its heading, over what it holds: "Recent history", "Needs attention". */
  readonly title?: string | undefined
  /** At the heading's end, quieter: what its numbers are — "share of the load". */
  readonly aside?: string | undefined
  /** Under the heading: what it holds, in a sentence. */
  readonly hint?: string | undefined
  /** It holds a `List`: its sides padded, its rows running edge to edge between them. */
  readonly list?: boolean
  /** What it holds went wrong: a plan the server would refuse. Ringed in red, never filled. */
  readonly refused?: boolean
  readonly onPress?: (() => void) | undefined
  readonly testID?: string | undefined
}

/**
 * A surface on the floor: radius 20, padded 16 (docs/design/README.md, "Layout"). Given a `title`,
 * headed: the title, its `aside` and `hint`, then what it holds, a group's gap apart.
 */
export function Card({
  children,
  title,
  aside,
  hint,
  list = false,
  refused = false,
  onPress,
  testID,
}: CardProps): React.JSX.Element {
  const look = [styles.card, list ? styles.list : null, refused ? styles.refused : null]
  const body =
    title === undefined ? (
      children
    ) : (
      <Stack gap="group">
        <Stack gap="tight">
          <Stack direction="row" align="baseline" gap="label">
            <Stack grow>
              <Text variant="heading">{title}</Text>
            </Stack>
            {aside === undefined ? null : (
              <Text variant="caption" tone="muted">
                {aside}
              </Text>
            )}
          </Stack>
          {hint === undefined ? null : (
            <Text variant="caption" tone="muted">
              {hint}
            </Text>
          )}
        </Stack>
        {children}
      </Stack>
    )
  if (onPress === undefined) {
    return (
      <View testID={testID} style={look}>
        {body}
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
      {body}
    </Pressable>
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
