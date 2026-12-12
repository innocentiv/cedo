import { Image, StyleSheet } from 'react-native'
import { ROW_THUMB_WIDTH, color, radius } from '../tokens.ts'
import { useLayout } from '../use-layout.ts'

/**
 * A picture of a movement — a video's thumbnail, an uploaded image — at the width it is given, in
 * the 16:9 a video is. `uri` already absolute: an upload's path is resolved by `apiUrl` first.
 */
export function Thumbnail({
  uri,
  label,
  size = 'full',
  testID,
}: {
  readonly uri: string
  /** What it shows, for a screen reader. */
  readonly label: string
  /** `row`: small, at the start of a list's row (#27); the width it is given otherwise. */
  readonly size?: 'full' | 'row'
  readonly testID?: string | undefined
}): React.JSX.Element {
  const rowWidth = ROW_THUMB_WIDTH[useLayout()]
  return (
    <Image
      source={{ uri }}
      accessibilityLabel={label}
      resizeMode="cover"
      style={[styles.image, size === 'row' ? [styles.row, { width: rowWidth }] : null]}
      testID={testID}
    />
  )
}

const styles = StyleSheet.create({
  image: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: radius.control,
    backgroundColor: color.surfaceRaised,
  },
  row: { borderRadius: radius.sm },
})
