import {
  type Exercise,
  areaMix,
  bodyLoads,
  canAddDay,
  canAddEntry,
  canRemoveDay,
  newDay,
  plannedSets,
} from '@cedo/contract'
import { AreaLegend, AreaMix, BodyMap, Button, Card, List, Stack, Text } from '../ui/index.ts'
import { DayHead, type DayMoves, EntryLine } from './outline-parts.tsx'
import { type DayDraft, keyDay, moveItem, removeAt, replaceAt } from './plan-draft.ts'
import { useTargetsById } from './use-entry-target.ts'

interface OutlineProps {
  readonly days: readonly DayDraft[]
  readonly library: ReadonlyMap<string, Exercise>
  /** Whose targets each row says, where one differs from the plan (ADR-0026). */
  readonly workoutId: string
  readonly canEdit: boolean
  /** The entry whose settings are open, by its key: it stays the one open as the plan moves. */
  readonly selected: string | null
  readonly onChange: (days: readonly DayDraft[]) => void
  readonly onSelect: (entryKey: string) => void
  readonly onAddEntry: (day: number) => void
  /**
   * Start, at each day's foot — none while a session is in progress, or before it is known. A day
   * not saved yet has no id to start from: its Start is there, disabled, so that Add exercise beside
   * it does not move under a tap as the save lands.
   */
  readonly start: { readonly onStart: (dayId: string) => void; readonly busy: boolean } | null
}

/**
 * A workout's page is its outline (#26): its days, each a card — its name, what it works by area
 * and on the body, its entries a row each — and Add day after them. A row opens the entry's
 * settings; a day is renamed where its name is, moved or removed beside it, given another exercise
 * or started at its foot. Every change goes to `onChange` whole, to be saved as made (ADR-0022).
 * Read-only for a reader: the same outline, an entry opening to what it asks and their own target,
 * nothing else to change but Start. See docs/08-frontend.md, "Editing a workout".
 */
export function Outline(props: OutlineProps): React.JSX.Element {
  const { days, canEdit, onChange } = props
  const movesOf = (d: number): DayMoves => ({
    up:
      d === 0
        ? undefined
        : () => {
            onChange(moveItem(days, d, d - 1))
          },
    down:
      d === days.length - 1
        ? undefined
        : () => {
            onChange(moveItem(days, d, d + 1))
          },
    remove: canRemoveDay(days)
      ? () => {
          onChange(removeAt(days, d))
        }
      : undefined,
  })
  return (
    <Stack gap="group" testID="plan-outline">
      {days.map((day, d) => (
        <DayCard key={day.key} day={day} index={d} moves={movesOf(d)} outline={props} />
      ))}
      {canEdit && canAddDay(days) ? (
        <Button
          title="Add day"
          kind="secondary"
          icon="add"
          onPress={() => {
            onChange([...days, keyDay(newDay(days.length))])
          }}
          testID="add-day"
        />
      ) : null}
    </Stack>
  )
}

/** A day of the outline, as a card: its head, what it works, its entries, and what is done at its foot. */
function DayCard({
  day,
  index: d,
  moves,
  outline,
}: {
  readonly day: DayDraft
  readonly index: number
  readonly moves: DayMoves
  readonly outline: OutlineProps
}): React.JSX.Element {
  const { days, library, canEdit, selected, onChange, onSelect, onAddEntry, start } = outline
  const targets = useTargetsById(outline.workoutId)
  const addable = canEdit && canAddEntry(day)
  return (
    <Card testID={`plan-day-${String(d)}`}>
      <Stack gap="group">
        <DayHead
          name={day.name}
          index={d}
          canEdit={canEdit}
          onRename={(name) => {
            onChange(replaceAt(days, d, { ...day, name }))
          }}
          moves={moves}
        />
        <DayWorks day={day} library={library} />
        {day.entries.length === 0 ? <Text tone="muted">No exercises yet.</Text> : null}
        <List>
          {day.entries.map((entry, e) => (
            <EntryLine
              key={entry.key}
              entry={entry}
              exercise={library.get(entry.exerciseId)}
              own={entry.id === undefined ? undefined : targets.get(entry.id)}
              current={selected === entry.key}
              // A reader opens it too: the plan said, and their own target to change.
              onPress={() => {
                onSelect(entry.key)
              }}
              onRemove={
                canEdit
                  ? () => {
                      onChange(replaceAt(days, d, { ...day, entries: removeAt(day.entries, e) }))
                    }
                  : undefined
              }
              at={{ day: d, entry: e }}
            />
          ))}
        </List>
        {addable || start !== null ? (
          <Stack direction="row" gap="label">
            {addable ? (
              <Button
                title="Add exercise"
                kind="secondary"
                icon="add"
                grow
                onPress={() => {
                  onAddEntry(d)
                }}
                testID={`add-entry-${String(d)}`}
              />
            ) : null}
            {start === null ? null : (
              <Button
                title={`Start ${day.name}`}
                kind="secondary"
                icon="start"
                grow
                busy={start.busy}
                disabled={day.id === undefined}
                onPress={() => {
                  if (day.id !== undefined) start.onStart(day.id)
                }}
                testID={`start-day-${String(d)}`}
              />
            )}
          </Stack>
        ) : null}
      </Stack>
    </Card>
  )
}

/**
 * What a day works as written, edited or not: its areas' mix and their legend beside the body, each
 * entry's working sets by its exercise's muscles (`plannedSets`). Nothing until it works something.
 */
function DayWorks({
  day,
  library,
}: {
  readonly day: DayDraft
  readonly library: ReadonlyMap<string, Exercise>
}): React.JSX.Element | null {
  const sets = plannedSets(
    day.entries.map((e) => ({ muscles: library.get(e.exerciseId)?.muscles, sets: e.sets })),
  )
  if (sets.length === 0) return null
  const mix = areaMix(sets)
  return (
    <Stack direction="row" align="center" gap="group">
      <Stack grow gap="label">
        <AreaMix mix={mix} />
        <AreaLegend mix={mix} />
      </Stack>
      <BodyMap loads={bodyLoads(sets)} size="card" label={`Muscles ${day.name} works`} />
    </Stack>
  )
}
