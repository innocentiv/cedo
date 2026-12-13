import { StyleSheet, View } from 'react-native'
import { type Dimension, type Load, type TrackingMode, stepped } from '@cedo/contract'
import { useWeightUnit } from '../../lib/weight-unit.ts'
import { DimensionInput } from './dimension-input.tsx'
import { IconButton } from '../art/icon.tsx'
import { Stack } from '../layout/stack.tsx'
import { STEPPER, color, space } from '../tokens.ts'

/**
 * One of the next set's numbers, large in its well, − and + under it. The steps are the
 * contract's (`stepped`): a pair of the smallest plates, a rep, five seconds, a hundred metres — or,
 * for a weight whose load is known, the next weight the athlete can load (#36). A tap on the number
 * types it, as any measured field is typed, and any weight may be typed.
 */
export function Stepper({
  dimension,
  tracking,
  load = null,
  value,
  onChange,
  testID,
}: {
  readonly dimension: Dimension
  readonly tracking: TrackingMode
  readonly load?: Load | null
  readonly value: number | null
  readonly onChange: (value: number | null) => void
  readonly testID: string
}): React.JSX.Element {
  const unit = useWeightUnit()
  const step = (by: 1 | -1) => () => {
    onChange(stepped(value, by, dimension, tracking, unit, load))
  }
  return (
    <View style={styles.well}>
      <DimensionInput
        dimension={dimension}
        tracking={tracking}
        value={value}
        onChange={onChange}
        size="large"
        testID={testID}
      />
      <Stack direction="row" gap="label" justify="center">
        <IconButton
          name="remove"
          label="One step less"
          onPress={step(-1)}
          testID={`${testID}-less`}
        />
        <IconButton name="add" label="One step more" onPress={step(1)} testID={`${testID}-more`} />
      </Stack>
    </View>
  )
}

const styles = StyleSheet.create({
  well: {
    flex: 1,
    // Beside a taller well — a weight asking Added or Assisted — its own centred in the same height.
    justifyContent: 'center',
    gap: space.sm,
    padding: STEPPER.inset,
    borderRadius: STEPPER.radius,
    backgroundColor: color.bg,
  },
})
