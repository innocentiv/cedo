import { AREA_LABELS, type Area } from '@cedo/contract'
import { StyleSheet, View } from 'react-native'
import Svg from 'react-native-svg'
import { art } from '../tokens.ts'
import { ArtShape } from './art.tsx'
import { AREA_GLYPHS } from './areas.generated.ts'

/**
 * An exercise's identity: its body area's glyph, in ink, on the area's colour (ADR-0033). Said aloud
 * as its area, "Legs", and never with text of its own, so a row's first line is still its title. An
 * exercise with no area — out of reach, or working no muscle — has a plain tile holding its place.
 */
export function AreaTile({
  area,
  size = 'row',
  testID,
}: {
  readonly area: Area | null
  readonly size?: keyof typeof art.tile.size
  readonly testID?: string
}): React.JSX.Element {
  const side = art.tile.size[size]
  const glyph = Math.round(side * art.tile.glyph)
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={area === null ? 'No body area' : AREA_LABELS[area]}
      testID={testID}
      style={[
        styles.tile,
        {
          width: side,
          height: side,
          borderRadius: Math.round(side * art.tile.corner),
          backgroundColor: area === null ? art.noArea : art.area[area],
        },
      ]}
    >
      {area === null ? null : (
        <Svg width={glyph} height={glyph} viewBox="0 0 24 24" color={art.ink}>
          <ArtShape node={AREA_GLYPHS[area]} />
        </Svg>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
})
