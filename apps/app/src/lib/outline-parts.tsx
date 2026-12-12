import { useState } from 'react'
import {
  MISSING_EQUIPMENT,
  type EntryTarget,
  type Exercise,
  areaOfExercise,
  entryPieces,
  exerciseName,
  formatPrescription,
  nameToKeep,
  setTargetOf,
} from '@cedo/contract'
import { AreaTile, IconButton, Input, RemoveButton, Row, Stack, Text } from '../ui/index.ts'
import type { EntryAt, EntryDraft } from './plan-draft.ts'
import { useWeightUnit } from './weight-unit.ts'

/** What can be done to a day as a whole, each absent where it cannot be. */
export interface DayMoves {
  readonly up: (() => void) | undefined
  readonly down: (() => void) | undefined
  readonly remove: (() => void) | undefined
}

/**
 * A day's name and what is done to it (#26): renamed where it reads — kept as the field is left, not
 * on every key, and put back if left empty, which no day may be called — up, down, and the bin,
 * asked twice. A reader sees the name.
 */
export function DayHead({
  name,
  index,
  canEdit,
  onRename,
  moves,
}: {
  readonly name: string
  readonly index: number
  readonly canEdit: boolean
  readonly onRename: (name: string) => void
  readonly moves: DayMoves
}): React.JSX.Element {
  const [typed, setTyped] = useState(name)
  // A name read again — saved elsewhere, or put back after a refusal — replaces what was typed.
  const [shown, setShown] = useState(name)
  if (shown !== name) {
    setShown(name)
    setTyped(name)
  }
  const keep = () => {
    const kept = nameToKeep(typed, name)
    if (kept === undefined) setTyped(name)
    else onRename(kept)
  }
  return (
    <Stack direction="row" align="center" gap="label">
      <Stack grow>
        {canEdit ? (
          <Input
            value={typed}
            onChangeText={setTyped}
            onBlur={keep}
            onSubmitEditing={keep}
            autoCapitalize="sentences"
            look="titleCompact"
            testID={`day-name-${String(index)}`}
          />
        ) : (
          <Text variant="titleCompact">{name}</Text>
        )}
      </Stack>
      {canEdit && moves.up !== undefined ? (
        <IconButton
          name="move-up"
          label="Move the day up"
          onPress={moves.up}
          testID={`day-up-${String(index)}`}
        />
      ) : null}
      {canEdit && moves.down !== undefined ? (
        <IconButton
          name="move-down"
          label="Move the day down"
          onPress={moves.down}
          testID={`day-down-${String(index)}`}
        />
      ) : null}
      {canEdit && moves.remove !== undefined ? (
        <RemoveButton
          label={`Remove ${name}`}
          onRemove={moves.remove}
          testID={`day-remove-${String(index)}`}
        />
      ) : null}
    </Stack>
  )
}

/**
 * An entry as a row: its area's tile, its exercise — after its superset's letter — what it
 * prescribes, and how it progresses, its next target after the rule where it moved. An exercise out
 * of the reader's reach has no settings to open: a blank tile, what it prescribes, that it is
 * unavailable, and the bin, which is the only way the plan saves again.
 */
export function EntryLine({
  entry,
  exercise,
  own,
  current,
  onPress,
  onRemove,
  at,
}: {
  readonly entry: EntryDraft
  readonly exercise: Exercise | undefined
  /** The viewer's own target on it: said after the plan, only where it moved (ADR-0026). */
  readonly own: Pick<EntryTarget, 'target' | 'changed'> | undefined
  readonly current: boolean
  readonly onPress: (() => void) | undefined
  /** None for a reader: the plan is not theirs to change. */
  readonly onRemove: (() => void) | undefined
  readonly at: EntryAt
}): React.JSX.Element {
  const unit = useWeightUnit()
  const sets = entry.sets.map((set) => ({ isWarmup: set.isWarmup, target: setTargetOf(set) }))
  const prescription = formatPrescription(sets, exercise?.tracking ?? null, unit)
  const place = `${String(at.day)}-${String(at.entry)}`
  const id = `plan-entry-${place}`
  if (exercise === undefined) {
    return (
      <Stack direction="row" align="center" gap="group" testID={id}>
        <AreaTile area={null} />
        <Stack grow gap="tight">
          <Text variant="rowTitle" tone="muted" testID={`${id}-unavailable`}>
            {exerciseName(null)}
          </Text>
          <Text variant="meta" tone="muted" testID={`${id}-target`}>
            {prescription}
          </Text>
          <Text variant="meta" tone="muted">
            Remove it to save
          </Text>
        </Stack>
        {onRemove === undefined ? null : (
          <RemoveButton
            label="Remove the unavailable exercise"
            onRemove={onRemove}
            testID={`${id}-remove`}
          />
        )}
      </Stack>
    )
  }
  const said = entryPieces(sets, entry.progression, exercise.tracking, unit, own ?? null)
  return (
    <Row
      lead={<AreaTile area={areaOfExercise(exercise)} />}
      title={exercise.name}
      meta={[
        ...(entry.supersetGroup === null
          ? []
          : [{ text: `Superset ${entry.supersetGroup}`, tone: 'default' as const }]),
        said.sets,
      ]}
      flag={
        exercise.doable
          ? undefined
          : { text: MISSING_EQUIPMENT, icon: 'missing-equipment' as const }
      }
      note={[
        said.rule,
        ...(said.next === null ? [] : [{ text: `next ${said.next}`, tone: 'default' as const }]),
      ]}
      onPress={onPress}
      current={current}
      testID={`plan-line-${place}`}
    />
  )
}
