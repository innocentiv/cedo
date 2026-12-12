import { MUSCLES, type MuscleLoad, type MuscleSlug, withMuscleToggled } from '@cedo/contract'
import { StyleSheet } from 'react-native'
import { Chip } from '../controls/chips.tsx'
import { Stack } from '../layout/stack.tsx'
import { Text } from '../text.tsx'
import { NumberInput } from '../controls/number-input.tsx'

export interface MusclePickerProps {
  readonly value: readonly MuscleLoad[]
  readonly onChange: (value: MuscleLoad[]) => void
}

/**
 * Which muscles a movement loads, and by how much: chosen, they start as an even split (#27), and
 * keep to one until someone sets them.
 *
 * The screen does NOT decide whether the loads are valid — `ExerciseCreate` in the contract refuses
 * anything that does not sum to 100, and the API, the MCP tools and this form all fail the same way
 * with the same message. The running total shown here is a hint, not a rule.
 * See docs/08-frontend.md.
 */
export function MusclePicker({ value, onChange }: MusclePickerProps): React.JSX.Element {
  const chosen = new Map(value.map((m) => [m.muscle, m.loadPct]))
  const total = value.reduce((sum, m) => sum + m.loadPct, 0)

  // An even split while the loads are untouched; once someone set them, theirs (#27).
  const toggle = (slug: MuscleSlug) => {
    onChange(withMuscleToggled(value, slug))
  }

  const setLoad = (slug: MuscleSlug, loadPct: number | null) => {
    onChange(
      value.map((m) => (m.muscle === slug ? { muscle: m.muscle, loadPct: loadPct ?? 0 } : m)),
    )
  }

  return (
    <Stack gap="label" testID="muscle-picker">
      <Text variant="caption" tone={total === 100 ? 'default' : 'muted'} testID="muscle-total">
        {`Load total ${total}% of 100%`}
      </Text>

      <Stack gap="tight">
        {value.map((m) => (
          <Stack key={m.muscle} direction="row" gap="label" align="center">
            {/* Width lives on a Stack, not the Text: `Text` takes no style by design. */}
            <Stack gap="tight" style={styles.name}>
              <Text variant="caption">
                {MUSCLES.find((x) => x.slug === m.muscle)?.name ?? m.muscle}
              </Text>
            </Stack>
            <NumberInput
              value={m.loadPct === 0 ? null : m.loadPct}
              onChange={(next) => {
                setLoad(m.muscle, next)
              }}
              placeholder="%"
              testID={`muscle-load-${m.muscle}`}
            />
          </Stack>
        ))}
      </Stack>

      <MuscleOptions chosen={chosen} onToggle={toggle} />
    </Stack>
  )
}

/**
 * Wrapped, not a horizontal scroller. There are 34 muscles, and a one-line scroller puts most of
 * them behind a sideways gesture nobody discovers.
 */
function MuscleOptions({
  chosen,
  onToggle,
}: {
  readonly chosen: ReadonlyMap<string, number>
  readonly onToggle: (slug: MuscleSlug) => void
}): React.JSX.Element {
  return (
    <Stack direction="row" gap="tight" wrap testID="muscle-options">
      {MUSCLES.map((muscle) => (
        <Chip
          key={muscle.slug}
          label={muscle.name}
          selected={chosen.has(muscle.slug)}
          onPress={() => {
            onToggle(muscle.slug)
          }}
          testID={`muscle-option-${muscle.slug}`}
        />
      ))}
    </Stack>
  )
}

const styles = StyleSheet.create({ name: { width: 120 } })
