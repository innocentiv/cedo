import { MUSCLES, type MuscleSlug } from '@cedo/contract'
import { useMemo } from 'react'
import { View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { art } from '../tokens.ts'
import { BODY_LINES, BODY_MUSCLES, BODY_SKIN, BODY_VIEW_BOX } from './body.generated.ts'

const [LEAST, MOST] = art.body.chalk

/** One channel of a `#rrggbb` colour, from the place it starts at. */
const channel = (hex: string, at: number): number => Number.parseInt(hex.slice(at, at + 2), 16)

/** Chalk for an amount of work above 0, up to 1 (`bodyLoads`): the more work, the brighter. */
const chalk = (load: number): string =>
  `#${[1, 3, 5]
    .map((at) => {
      const from = channel(LEAST, at)
      return Math.round(from + (channel(MOST, at) - from) * Math.min(load, 1))
    })
    .map((n) => n.toString(16).padStart(2, '0'))
    .join('')}`

const SEAM = {
  stroke: art.body.seam,
  strokeWidth: art.body.seamWidth,
  strokeLinejoin: 'round',
  strokeLinecap: 'round',
} as const

/**
 * The body, front and back, each muscle lit in chalk by its share of the work (`bodyLoads`): the
 * most worked brightest, one not worked left unlit (ADR-0033). Drawn as few paths as it can be: the
 * skin, the unlit muscles as one, each lit muscle, the lines (ADR-0035). Said aloud by `label`.
 */
export function BodyMap({
  loads,
  size = 'hero',
  label = 'Muscles worked',
  testID,
}: {
  readonly loads: Partial<Record<MuscleSlug, number>>
  readonly size?: keyof typeof art.map.size
  readonly label?: string
  readonly testID?: string
}): React.JSX.Element {
  const { lit, unlit } = useMemo(() => {
    const worked = MUSCLES.filter((m) => (loads[m.slug] ?? 0) > 0).map((m) => m.slug)
    return {
      lit: worked,
      unlit: MUSCLES.filter((m) => !worked.includes(m.slug))
        .map((m) => BODY_MUSCLES[m.slug])
        .join(' '),
    }
  }, [loads])
  return (
    <View accessibilityRole="image" accessibilityLabel={label} testID={testID}>
      <Svg width={art.map.size[size]} height={art.map.size[size]} viewBox={BODY_VIEW_BOX}>
        <Path d={BODY_SKIN} fill={art.body.skin} {...SEAM} />
        {unlit === '' ? null : <Path d={unlit} fill={art.body.unlit} {...SEAM} />}
        {lit.map((muscle) => (
          <Path key={muscle} d={BODY_MUSCLES[muscle]} fill={chalk(loads[muscle] ?? 0)} {...SEAM} />
        ))}
        <Path d={BODY_LINES} fill="none" {...SEAM} />
      </Svg>
    </View>
  )
}
