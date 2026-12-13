import { useState } from 'react'
import type { Workout } from '@cedo/contract'
import { Screen, Stack, Text, useLayout } from '../ui/index.ts'
import { EntryPane, EntrySheet, chosenEntry } from './entry-place.tsx'
import { ExercisePicker } from './exercise-picker.tsx'
import { withEntriesAdded } from './plan-draft.ts'
import { usePlanEditor } from './use-plan-editor.ts'
import { CopyFooter, DeleteWorkout, InProgress, useStartDay } from './workout-actions.tsx'
import { WorkoutHead, WorkoutTitle } from './workout-head.tsx'
import { Outline } from './workout-outline.tsx'

/**
 * A workout's page (#26): its outline, edited in place and saved as each change is made — no edit
 * mode, no Save (ADR-0022). An entry's settings open in a sheet, or in a pane beside the outline on
 * a desktop. See docs/08-frontend.md, "Editing a workout".
 */
export function WorkoutBody({
  workout,
  reread,
  goBack,
}: {
  readonly workout: Workout
  readonly reread: () => Promise<Workout | null>
  /** Back to where the page was opened from: after Back, or after a delete. */
  readonly goBack: () => void
}): React.JSX.Element {
  const editor = usePlanEditor(workout, reread)
  // By key, not position: the entry stays the one open as it moves, and closes once it is gone.
  const [selected, setSelected] = useState<string | null>(null)
  const [picking, setPicking] = useState<number | null>(null)
  const desk = useLayout() === 'tablet'
  const starting = useStartDay(workout.id)
  const { days } = editor

  if (picking !== null) {
    return (
      <ExercisePicker
        title={`Add to ${days[picking]?.name ?? 'the day'}`}
        onCancel={() => {
          setPicking(null)
        }}
        already={new Set(days[picking]?.entries.map((e) => e.exerciseId) ?? [])}
        onPick={(exercises) => {
          for (const exercise of exercises) editor.pick(exercise)
          const added = withEntriesAdded(days, picking, exercises)
          editor.change(added.days)
          setSelected(added.first)
          setPicking(null)
        }}
      />
    )
  }

  const { exercise, settings } = chosenEntry(workout, editor, selected)
  const close = () => {
    setSelected(null)
  }
  const outline = (
    <>
      {starting.error === null ? null : <Text tone="danger">{starting.error}</Text>}
      <InProgress resume={starting.resume} />
      <Outline
        days={days}
        library={editor.library}
        workoutId={workout.id}
        canEdit={workout.canEdit}
        selected={selected}
        onChange={editor.change}
        onSelect={setSelected}
        onAddEntry={setPicking}
        start={starting.start === null ? null : { onStart: starting.start, busy: starting.busy }}
      />
      {workout.canEdit ? <DeleteWorkout workoutId={workout.id} onDeleted={goBack} /> : null}
    </>
  )

  const page = (
    <Stack gap="group">
      <WorkoutHead
        // Notes saved elsewhere are shown by `WrittenNotes` itself — unless they are being written
        // here: no key on them, which would remount it and lose the words being typed (#51).
        workout={workout}
        status={workout.canEdit ? editor.status : null}
      />
      <Stack gap="section">{outline}</Stack>
    </Stack>
  )
  return (
    <Screen
      testID="workout-detail-screen"
      ownHeading={
        <WorkoutTitle
          // Read again with another name — saved elsewhere — its field starts from that.
          key={workout.name}
          workout={workout}
          canEdit={workout.canEdit}
          onBack={goBack}
        />
      }
      footer={workout.canEdit ? undefined : <CopyFooter workoutId={workout.id} />}
      // On a desktop the entry's pane beside the outline, each its own scroll: an entry on the last
      // day opens beside it, not at the top of the page (#50). The name and Back are the screen's
      // heading, pinned over both; the notes scroll with the outline, so a long note takes no
      // height from the pane. A reader opens an entry too: the plan said, and their own target.
      columns={{
        main: page,
        pane: (
          <EntryPane exercise={exercise} canEdit={workout.canEdit} onClose={close}>
            {settings}
          </EntryPane>
        ),
        chosen: selected,
      }}
    >
      {desk ? null : (
        <EntrySheet exercise={exercise} onClose={close}>
          {settings}
        </EntrySheet>
      )}
    </Screen>
  )
}
