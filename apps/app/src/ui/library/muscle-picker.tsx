import {
  AREA_LABELS,
  MUSCLES,
  type MuscleLoad,
  type MuscleSlug,
  areaOf,
  exerciseLoads,
  withMuscleToggled,
} from '@cedo/contract'
import { AreaTile } from '../art/area-tile.tsx'
import { BodyMap } from '../art/body-map.tsx'
import { Chip } from '../controls/chips.tsx'
import { Card } from '../layout/card.tsx'
import { Stack } from '../layout/stack.tsx'
import { Text } from '../text.tsx'
import { MuscleLoadRow } from '../rows/muscle-load-row.tsx'

export interface MusclePickerProps {
  readonly value: readonly MuscleLoad[]
  readonly onChange: (value: MuscleLoad[]) => void
}

/**
 * Which muscles a movement loads, and by how much, on a card: the body lit as they are chosen, the
 * area it will be shown as, the running total, a row a chosen muscle — its load, and a tap to take
 * it off — then every muscle by name. Chosen, they start as an even split (#27), and keep to one
 * until someone sets them.
 *
 * The screen does NOT decide whether the loads are valid — `ExerciseCreate` in the contract refuses
 * anything that does not sum to 100, and the API, the MCP tools and this form all fail the same way
 * with the same message. The running total shown here is a hint, not a rule.
 * See docs/08-frontend.md.
 */
export function MusclePicker({ value, onChange }: MusclePickerProps): React.JSX.Element {
  const chosen = new Map(value.map((m) => [m.muscle, m.loadPct]))
  const total = value.reduce((sum, m) => sum + m.loadPct, 0)
  const area = areaOf(value)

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
    <Card testID="muscle-picker">
      <Stack gap="group">
        <Stack align="center">
          <BodyMap loads={exerciseLoads(value)} label="Muscles chosen" />
        </Stack>
        <Text variant="caption" tone="muted">
          Choose each muscle it works from the names below; chosen muscles start as an even split.
          Set each load here.
        </Text>
        {area === null ? null : (
          <Stack direction="row" align="center" gap="label">
            <AreaTile area={area} size="chip" />
            <Text tone="muted">{`Shown as ${AREA_LABELS[area]}`}</Text>
          </Stack>
        )}
        <Stack direction="row" align="baseline" gap="label">
          <Stack grow>
            <Text variant="caption" tone="muted">
              Load total
            </Text>
          </Stack>
          <Text
            variant="clock"
            tone={total === 100 ? 'default' : 'muted'}
            testID="muscle-total"
          >{`${String(total)}%`}</Text>
          <Text variant="caption" tone="muted">
            of 100%
          </Text>
        </Stack>

        {value.map((m) => (
          <MuscleLoadRow
            key={m.muscle}
            name={MUSCLES.find((x) => x.slug === m.muscle)?.name ?? m.muscle}
            load={m}
            onLoad={(next) => {
              setLoad(m.muscle, next)
            }}
            onRemove={() => {
              toggle(m.muscle)
            }}
          />
        ))}

        <MuscleOptions chosen={chosen} onToggle={toggle} />
      </Stack>
    </Card>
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
