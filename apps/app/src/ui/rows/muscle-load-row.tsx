import type { MuscleLoad } from '@cedo/contract'
import { StyleSheet, View } from 'react-native'
import { IconButton } from '../art/icon.tsx'
import { NumberInput } from '../controls/number-input.tsx'
import { Stack } from '../layout/stack.tsx'
import { Text } from '../text.tsx'
import { CONTROL_HEIGHT } from '../tokens.ts'

/** A muscle chosen on the form: its name, its share of the load in percent, and a tap to take it off. */
export function MuscleLoadRow({
  name,
  load,
  onLoad,
  onRemove,
}: {
  readonly name: string
  readonly load: MuscleLoad
  readonly onLoad: (loadPct: number | null) => void
  readonly onRemove: () => void
}): React.JSX.Element {
  return (
    <Stack direction="row" gap="label" align="center">
      <Stack grow>
        <Text variant="rowTitle">{name}</Text>
      </Stack>
      {/* Width lives on a View: a load is a few digits, the name takes the rest. */}
      <View style={styles.load}>
        <NumberInput
          value={load.loadPct === 0 ? null : load.loadPct}
          onChange={onLoad}
          unit="%"
          testID={`muscle-load-${load.muscle}`}
        />
      </View>
      <IconButton
        name="remove"
        label={`Take ${name} off`}
        onPress={onRemove}
        testID={`muscle-remove-${load.muscle}`}
      />
    </Stack>
  )
}

const styles = StyleSheet.create({ load: { width: CONTROL_HEIGHT * 2 } })
