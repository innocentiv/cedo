import { AREA_LABELS, type AreaShare, mixLegend } from '@cedo/contract'
import { StyleSheet, View } from 'react-native'
import { Text } from '../text.tsx'
import { art, space } from '../tokens.ts'

/** `Legs 48%`: a share as it is said. */
const said = (share: AreaShare): string => `${AREA_LABELS[share.area]} ${String(share.pct)}%`

/**
 * How a day, a session or a period split across the body areas (`areaMix`): a bar of every area
 * worked, each as long as its share, in its colour. Said aloud as the shares, largest first.
 */
export function AreaMix({
  mix,
  stacked = false,
  testID,
}: {
  readonly mix: readonly AreaShare[]
  /** Its shares one above another, filling what holds it: a day of the week's strip. */
  readonly stacked?: boolean
  readonly testID?: string
}): React.JSX.Element {
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={mix.map((share) => said(share)).join(', ')}
      testID={testID}
      style={stacked ? styles.stack : styles.bar}
    >
      {mix.map((share) => (
        <View
          key={share.area}
          style={[
            stacked ? null : styles.segment,
            { flex: share.pct, backgroundColor: art.area[share.area] },
          ]}
        />
      ))}
    </View>
  )
}

/** The shares worth reading (`mixLegend`), each with its colour's dot, under its bar. */
export function AreaLegend({ mix }: { readonly mix: readonly AreaShare[] }): React.JSX.Element {
  return (
    <View style={styles.legend}>
      {mixLegend(mix).map((share) => (
        <View key={share.area} style={styles.item}>
          <View style={[styles.dot, { backgroundColor: art.area[share.area] }]} />
          <Text variant="caption" tone="muted">
            {AREA_LABELS[share.area]}
          </Text>
          <Text variant="label">{`${String(share.pct)}%`}</Text>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', height: art.mix.thickness, gap: art.mix.gap },
  stack: { flex: 1, gap: art.mix.stackGap },
  segment: { borderRadius: art.mix.corner },
  legend: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.xs, columnGap: space.md },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dot: { width: art.mix.dot, height: art.mix.dot, borderRadius: art.mix.dotCorner },
})
