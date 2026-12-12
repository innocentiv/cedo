import { StyleSheet, View } from 'react-native'
import type { MuscleBar } from '@cedo/contract'
import { Stack } from '../layout/stack.tsx'
import { Meter } from '../progress/meter.tsx'
import { Text } from '../text.tsx'
import { space } from '../tokens.ts'

/** The muscles most worked, a line each: its name, a bar of its share, its sets (`muscleBars`). */
export function MuscleBars({
  bars,
  testID,
}: {
  readonly bars: readonly MuscleBar[]
  readonly testID?: string | undefined
}): React.JSX.Element {
  return (
    <Stack gap="label" testID={testID}>
      {bars.map((bar) => (
        <Stack key={bar.muscle} direction="row" align="center" gap="group">
          <Stack grow>
            <Text variant="label" numberOfLines={1}>
              {bar.name}
            </Text>
          </Stack>
          <Stack grow>
            <Meter share={bar.share} />
          </Stack>
          <View style={styles.value}>
            <Text variant="mono" tone="muted" align="right">
              {bar.sets}
            </Text>
          </View>
        </Stack>
      ))}
    </Stack>
  )
}

const styles = StyleSheet.create({
  /** Wide enough for `12.5`, so every bar ends level. */
  value: { minWidth: space.xxl },
})
