import { StyleSheet, View } from 'react-native'
import {
  type ExerciseHistory,
  type TrendPoint,
  formatStall,
  formatTrendPoint,
  trendName,
  trendOf,
} from '@cedo/contract'
import { useWeightUnit } from '../../lib/weight-unit.ts'
import { Stack } from '../layout/stack.tsx'
import { Meta } from '../meta.tsx'
import { Text } from '../text.tsx'
import { color, radius, space } from '../tokens.ts'

const BAR_HEIGHT = 72

/**
 * Am I progressing? A bar per session, oldest first, as the contract draws it (`trendOf` — none
 * under two sessions), the first and the latest said in its words (`formatTrendPoint`), and the
 * server's stall (`ExerciseHistory.stalled`) as a badge: shown whenever there is one, trend or no
 * trend — a lift stalled at fifteen reps has nothing to estimate, and is still stalled. Drawn on
 * the card that holds it, the history's.
 */
export function ProgressTrend({
  history,
  testID,
}: {
  readonly history: ExerciseHistory
  readonly testID: string
}): React.JSX.Element | null {
  const unit = useWeightUnit()
  const points = trendOf(history)
  const { stalled, tracking } = history
  if (points.length === 0 && stalled === null) return null

  return (
    <Stack gap="label" testID={testID}>
      <Stack direction="row" gap="label" align="center">
        <Stack grow>
          <Text variant="label" tone="muted">
            {points.length === 0 ? 'Progress' : trendName(points)}
          </Text>
        </Stack>
        {stalled === null ? null : (
          <Meta
            pieces={[
              { text: 'Stalled', icon: 'stalled', tone: 'default' },
              { text: formatStall(stalled, tracking, unit), testID: `${testID}-stalled` },
            ]}
          />
        )}
      </Stack>
      {points.length === 0 ? null : (
        <Bars points={points} said={(p) => formatTrendPoint(p, tracking, unit)} testID={testID} />
      )}
    </Stack>
  )
}

/** The bars, and the first and the latest in words. */
function Bars({
  points,
  said,
  testID,
}: {
  readonly points: readonly TrendPoint[]
  readonly said: (point: TrendPoint) => string
  readonly testID: string
}): React.JSX.Element | null {
  const [first] = points
  const latest = points.at(-1)
  if (first === undefined || latest === undefined) return null
  // Read by its change, so drawn from just below the lowest point: from zero, 64 kg against 70 kg
  // were bars of one height. A quarter of the height is kept, so the lowest is still a bar.
  const values = points.map((p) => p.value)
  const [lowest, highest] = [Math.min(...values), Math.max(...values)]
  const heightOf = (value: number) =>
    highest === lowest
      ? BAR_HEIGHT
      : BAR_HEIGHT * (0.25 + (0.75 * (value - lowest)) / (highest - lowest))
  return (
    <>
      <View style={styles.bars} testID={`${testID}-bars`}>
        {points.map((p) => (
          <View
            key={p.sessionId}
            style={[styles.bar, p === latest ? styles.latest : null, { height: heightOf(p.value) }]}
          />
        ))}
      </View>
      <Stack direction="row" gap="label">
        <Stack grow>
          <Text variant="mark" tone="muted" testID={`${testID}-first`}>
            {`${said(first)} at first`}
          </Text>
        </Stack>
        <Text variant="clock" testID={`${testID}-latest`}>
          {`${said(latest)} now`}
        </Text>
      </Stack>
    </>
  )
}

const styles = StyleSheet.create({
  bars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space.xs,
    height: BAR_HEIGHT,
  },
  bar: { flex: 1, backgroundColor: color.textFaint, borderRadius: radius.sm, maxWidth: 40 },
  /** Now: in chalk, where the eye goes. */
  latest: { backgroundColor: color.text },
})
