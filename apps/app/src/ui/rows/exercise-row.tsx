import { StyleSheet, View } from 'react-native'
import { Row } from './row.tsx'
import { Text } from '../text.tsx'
import { Thumbnail } from '../art/thumbnail.tsx'
import { ROW_THUMB_WIDTH, color, radius } from '../tokens.ts'
import { useLayout } from '../use-layout.ts'

/**
 * An exercise in a list (#27): its picture — its video's thumbnail, or a quiet slot with its
 * initial holding the place, so every name starts on one edge — its name, and what it mostly works.
 * Chosen, in a picker that adds several at once, it says so with a check; `tag` says anything else
 * short — "In this day", "Pinned". The library's phase of the redesign leads it with its area's
 * tile, and puts the small body map after it.
 */
export function ExerciseRow({
  name,
  muscles,
  thumbnail,
  tag,
  chosen = false,
  current = false,
  onPress,
  testID,
}: {
  readonly name: string
  readonly muscles: string
  /** Absolute: a path the API answered resolved first (`apiUrl`). */
  readonly thumbnail: string | null
  readonly tag?: string | undefined
  readonly chosen?: boolean
  /** The one open beside the list (#29): its ground raised, as a list's current row is. */
  readonly current?: boolean
  readonly onPress: () => void
  readonly testID: string
}): React.JSX.Element {
  const layout = useLayout()
  return (
    <Row
      lead={
        thumbnail === null ? (
          <View style={[styles.slot, { width: ROW_THUMB_WIDTH[layout] }]}>
            <Text variant="label" tone="faint">
              {name.charAt(0).toUpperCase()}
            </Text>
          </View>
        ) : (
          <Thumbnail uri={thumbnail} label={`${name}, video`} size="row" />
        )
      }
      title={name}
      nameTestID={`${testID}-name`}
      meta={[tag === undefined ? muscles : `${tag} · ${muscles}`]}
      chosen={chosen}
      current={current}
      ruled
      onPress={onPress}
      testID={testID}
    />
  )
}

const styles = StyleSheet.create({
  slot: {
    aspectRatio: 16 / 9,
    borderRadius: radius.sm,
    backgroundColor: color.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
