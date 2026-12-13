import { AreaBlock } from './layout/area-block.tsx'
import { NumberInput } from './controls/number-input.tsx'
import { SetMarks } from './session/set-marks.tsx'
import { SetRow } from './rows/set-row.tsx'
import { Stack } from './layout/stack.tsx'
import { Text } from './text.tsx'
import { TimerButton } from './controls/timer-button.tsx'

/**
 * The training screens' parts on `/kit` (app/kit.tsx), apart so the route keeps to its length: the
 * session's block in an area's colour, its sets' marks in each look, the rest's control, a set of a
 * finished session, closed and open, and a count typed.
 */
export function KitTrainParts({ onPress }: { readonly onPress: () => void }): React.JSX.Element {
  return (
    <Stack gap="group">
      <AreaBlock area="legs">
        <Stack gap="label">
          <Text variant="titleCompact" tone="ink">
            Barbell Back Squat
          </Text>
          <SetMarks
            sets={[
              { key: 'w', isWarmup: true, mark: 'done', label: '1' },
              { key: '1', isWarmup: false, mark: 'best', label: '1' },
              { key: '2', isWarmup: false, mark: 'done', label: '2' },
              { key: '3', isWarmup: false, mark: 'next', label: '3' },
              { key: '4', isWarmup: false, mark: 'waiting', label: '4' },
              { key: '5', isWarmup: false, mark: 'todo', label: '5' },
            ]}
            ink
            testID="kit-marks-ink"
          />
        </Stack>
      </AreaBlock>
      <AreaBlock area={null}>
        <SetMarks
          sets={[
            { key: '1', isWarmup: false, mark: 'done', label: '1' },
            { key: '2', isWarmup: false, mark: 'next', label: '2' },
            { key: '3', isWarmup: false, mark: 'todo', label: '3' },
          ]}
          ink={false}
          testID="kit-marks"
        />
      </AreaBlock>
      <TimerButton
        label="Rest"
        clock="1:58"
        left={0.6}
        adds="30 s"
        said="Rest, 1:58 left. Add 30 seconds"
        onPress={onPress}
        testID="kit-timer"
      />
      <SetRow
        label="Warm-up"
        warmup
        effort="5 × 40 kg"
        rest={[]}
        best={false}
        open={false}
        onPress={onPress}
        testID="kit-set-warmup"
      />
      <SetRow
        label="Set 1"
        warmup={false}
        effort="5 × 107.5 kg"
        rest={['2 in reserve']}
        best
        open
        onPress={onPress}
        testID="kit-set-open"
      />
      <NumberInput value={3} onChange={onPress} unit="sets" testID="kit-count" />
    </Stack>
  )
}
