import { AREA_LABELS, type Area } from '@cedo/contract'
import { StyleSheet, View } from 'react-native'
import Svg from 'react-native-svg'
import { art } from '../tokens.ts'
import { ArtShape } from './art.tsx'
import { AREA_GLYPHS } from './areas.generated.ts'

/**
 * Where a tile is drawn: an exercise's page (96), a map's thumbnail beside it (48), every exercise
 * row (40), a chip or a dense table (32).
 */
export type TileSize = 32 | 40 | 48 | 96

/**
 * An exercise's identity: its body area's glyph, in ink, on the area's colour (ADR-0033). Said aloud
 * as its area, "Legs", and never with text of its own, so a row's first line is still its title.
 */
export function AreaTile({
  area,
  size = 40,
  testID,
}: {
  readonly area: Area
  readonly size?: TileSize
  readonly testID?: string
}): React.JSX.Element {
  const glyph = Math.round(size * art.tile.glyph)
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={AREA_LABELS[area]}
      testID={testID}
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * art.tile.corner),
          backgroundColor: art.area[area],
        },
      ]}
    >
      <Svg width={glyph} height={glyph} viewBox="0 0 24 24" color={art.ink}>
        <ArtShape node={AREA_GLYPHS[area]} />
      </Svg>
    </View>
  )
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
})
