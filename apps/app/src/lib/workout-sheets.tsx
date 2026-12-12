import { useState } from 'react'
import {
  type Exercise,
  areaOfExercise,
  exerciseLoads,
  musclesByLoad,
  notesToKeep,
} from '@cedo/contract'
import {
  AreaTile,
  ConfirmButton,
  Field,
  Icon,
  InlineProse,
  Input,
  MuscleShares,
  Prose,
  Sheet,
  Stack,
  Text,
  Well,
} from '../ui/index.ts'
import { ExerciseVideo } from './exercise-media.tsx'

/**
 * How to do an exercise, mid-set, without leaving the session (#24): its cue for this entry, what
 * it is, how it is done, the muscles it works — most first — and its video, as a picture and a
 * link to watch it.
 */
export function HowTo({
  exercise,
  cue,
  onClose,
}: {
  readonly exercise: Exercise | null
  readonly cue: string | null
  readonly onClose: () => void
}): React.JSX.Element {
  const video = exercise?.media.find((m) => m.kind === 'video_link')
  // Said only when there is something to say: an empty field is as good as none.
  const description = exercise?.description?.trim() ?? ''
  const instructions = exercise?.instructions?.trim() ?? ''
  return (
    <Sheet
      open={exercise !== null}
      onClose={onClose}
      title={exercise?.name ?? ''}
      lead={<AreaTile area={areaOfExercise(exercise)} size="chip" />}
      testID="how-to"
    >
      {cue === null ? null : (
        <Well>
          <Stack direction="row" gap="label">
            <Icon name="cue" size="inline" />
            <Stack grow>
              <InlineProse text={cue} variant="label" />
            </Stack>
          </Stack>
        </Well>
      )}
      {description === '' ? null : <Prose text={description} tone="muted" />}
      {instructions === '' ? null : (
        <Part title="How to">
          <Prose text={instructions} />
        </Part>
      )}
      <Part title="Muscles it works">
        <MuscleShares
          muscles={musclesByLoad(exercise?.muscles ?? [])}
          loads={exerciseLoads(exercise?.muscles ?? [])}
          label={`Muscles ${exercise?.name ?? ''} works`}
          testID="how-to-muscles"
        />
      </Part>
      {video === undefined ? null : (
        <Part title="Video">
          <ExerciseVideo
            video={video}
            label={`${exercise?.name ?? ''}, video`}
            look="button"
            testID="how-to-video"
          />
        </Part>
      )}
    </Sheet>
  )
}

/** A part of how to do it: its name, small, over it. */
function Part({
  title,
  children,
}: {
  readonly title: string
  readonly children: React.ReactNode
}): React.JSX.Element {
  return (
    <Stack gap="label">
      <Text variant="fieldLabel" tone="muted">
        {title}
      </Text>
      {children}
    </Stack>
  )
}

/**
 * The session's menu (#24): its notes, kept as the menu closes — nothing to save, nothing to lose by
 * closing — and Finish, asked twice, finishing being final. Leaving the session open is the
 * header's back, not a choice in here: a menu of Close beside Leave it open asked the athlete to tell
 * two ways out apart. Finish is also offered in the Log button's place once every set of the day is
 * logged.
 */
export function WorkoutMenu({
  open,
  onClose,
  ended,
  workoutNotes,
  notes,
  onSaveNotes,
  onFinish,
  busy,
  error,
}: {
  readonly open: boolean
  readonly onClose: () => void
  readonly ended: boolean
  /**
   * How the workout followed is run — effort, a bad day's rule — to read on the day it is needed
   * (#51); never written here. Null when it has none, or the session follows none.
   */
  readonly workoutNotes: string | null
  readonly notes: string | null
  readonly onSaveNotes: (notes: string | null) => Promise<void>
  readonly onFinish: () => Promise<void>
  readonly busy: boolean
  readonly error: string | null
}): React.JSX.Element {
  const [draft, setDraft] = useState(notes ?? '')
  const close = () => {
    const kept = notesToKeep(draft, notes)
    // A refusal is said on the workout, where the athlete is once this closes (`session-error`).
    if (kept !== undefined) void onSaveNotes(kept)
    onClose()
  }
  return (
    <Sheet open={open} onClose={close} title="Session" testID="session-menu">
      {workoutNotes === null ? null : (
        <Stack gap="label">
          <Text variant="fieldLabel" tone="muted">
            Workout notes
          </Text>
          <Prose text={workoutNotes} well testID="session-workout-notes" />
        </Stack>
      )}
      <Field label="Notes">
        <Input
          value={draft}
          onChangeText={setDraft}
          placeholder="How it went, what to change"
          multiline
          testID="session-notes"
        />
      </Field>
      {ended ? null : (
        <Stack gap="label">
          <ConfirmButton
            title="Finish session"
            kind="primary"
            icon="finish-session"
            busy={busy}
            error={error}
            onConfirm={onFinish}
            testID="finish-session"
          />
          <Text variant="caption" tone="muted" align="center">
            Asks again before it ends the session.
          </Text>
        </Stack>
      )}
    </Sheet>
  )
}
