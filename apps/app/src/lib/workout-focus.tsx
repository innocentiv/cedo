import {
  type Exercise,
  type SessionEntry,
  type WeightUnit,
  areaOfExercise,
  exerciseName,
  formatEffort,
  loggerAsks,
  prescriptionOf,
} from '@cedo/contract'
import {
  AfterSet,
  ConfirmButton,
  FocusHeading,
  FocusLogger,
  type JustLogged,
  SetMarks,
  Stack,
  Text,
} from '../ui/index.ts'
import { useLoads } from './use-loads.ts'
import type { WorkoutSets, WorkoutShown } from './workout-state.ts'

/**
 * What is in focus (#24), and how it shows: of a planned day, an entry out of reach or the day done;
 * of any session, the logger of an entry or an exercise added (`Focus`) — the set just logged in
 * Log's place (#63). Which it is is the contract's `workoutView`, and what the logger asks its
 * `loggerAsks`; this renders them.
 */

/** An entry whose exercise the reader can no longer see: what it asked, and nothing to log. */
function Unavailable({
  entry,
  unit,
}: {
  readonly entry: SessionEntry
  readonly unit: WeightUnit
}): React.JSX.Element {
  const asked = prescriptionOf(entry)?.target
  return (
    <Stack gap="label" testID={`log-entry-${entry.index}`}>
      <Text variant="title">{exerciseName(null)}</Text>
      <Text tone="muted" testID={`log-entry-${entry.index}-target`}>
        {`Prescribed ${asked === undefined ? 'nothing' : formatEffort(asked, null, unit)}`}
      </Text>
      <Text variant="caption" tone="muted" testID={`log-entry-${entry.index}-unavailable`}>
        Nothing more can be logged against it.
      </Text>
    </Stack>
  )
}

/** A focus with something to log: an entry of the day, or an exercise added. */
type Logging = Extract<WorkoutShown['focus'], { kind: 'entry' | 'added' }>

/** The focus, when it has something to log: what the block heads and the logger logs to. */
export const loggingOf = (focus: WorkoutShown['focus']): Logging | null =>
  focus.kind === 'entry' || focus.kind === 'added' ? focus : null

/**
 * What the logger shows of what it logs to: an entry's exercise and cue; an exercise added has no
 * cue, and is at hand whole — how to do it, what loads it — only when picked this open.
 */
const shownOf = (focus: Logging, full: readonly Exercise[]) =>
  focus.kind === 'entry'
    ? {
        exercise: focus.entry.exercise,
        whole: focus.entry.exercise,
        cue: focus.entry.cue,
        testID: `log-entry-${focus.entry.index}`,
      }
    : {
        exercise: focus.exercise,
        whole: full.find((e) => e.id === focus.exercise.id),
        cue: null,
        testID: `adhoc-${focus.exercise.id}`,
      }

/** The area of what is in focus: the block's colour, none — its neutral ground — for nothing. */
export const focusArea = (focus: Logging | null, full: readonly Exercise[]) =>
  focus === null ? null : areaOfExercise(shownOf(focus, full).exercise)

/**
 * What heads the session's block under its header (#24): the exercise in focus, how to do it, its
 * cue, and its sets as marks — as the contract's `loggerAsks` marks them.
 */
export function FocusTop({
  focus,
  full,
  sets,
  onHowTo,
  unit,
  ink,
}: {
  readonly focus: Logging
  readonly full: readonly Exercise[]
  readonly sets: WorkoutSets
  readonly onHowTo: (exercise: Exercise, cue: string | null) => void
  readonly unit: WeightUnit
  readonly ink: boolean
}): React.JSX.Element {
  const asks = loggerAsks(focus, sets.waiting, unit)
  const { exercise, whole, cue, testID } = shownOf(focus, full)
  return (
    <>
      <FocusHeading
        name={exercise.name}
        cue={cue}
        ink={ink}
        onHowTo={
          whole === undefined
            ? undefined
            : () => {
                onHowTo(whole, cue)
              }
        }
        testID={testID}
      />
      <SetMarks sets={asks.marks} ink={ink} testID={`${testID}-sets`} />
    </>
  )
}

/** The entry or exercise in focus: the next set large, and Log — as `loggerAsks` decides them. */
export function Focus({
  focus,
  full,
  sets,
  after,
  unit,
}: {
  readonly focus: Logging
  /** The exercises picked this open, whole. */
  readonly full: readonly Exercise[]
  readonly sets: WorkoutSets
  /** The set just logged, while it can be taken back: in Log's place (#63). */
  readonly after: JustLogged | null
  readonly unit: WeightUnit
}): React.JSX.Element {
  const asks = loggerAsks(focus, sets.waiting, unit)
  const { exercise, whole, testID } = shownOf(focus, full)
  // Its weights as the athlete can load them, when the whole exercise is at hand (#36).
  const load = useLoads()(whole)
  return (
    <FocusLogger
      // The numbers start again from what the next set asks when the key changes.
      key={asks.key}
      tracking={exercise.tracking}
      next={asks.next}
      from={asks.from}
      after={after}
      progressed={asks.progressed}
      last={asks.last}
      busy={sets.busy}
      load={load}
      onLog={(set) => {
        sets.record.log({ ...asks.logsAgainst, ...set })
      }}
      testID={testID}
    />
  )
}

/**
 * What is in focus: an unavailable entry, all done — Finish — or what is logged: an entry, or an
 * exercise added. Where nothing is logged — the day done, an entry out of reach — the set just
 * logged is said above it.
 */
export function InFocus({
  focus,
  sets,
  full,
  after,
  onFinish,
  finishing,
  unit,
}: {
  readonly focus: WorkoutShown['focus']
  readonly sets: WorkoutSets
  readonly full: readonly Exercise[]
  readonly after: JustLogged | null
  readonly onFinish: () => Promise<void>
  readonly finishing: boolean
  readonly unit: WeightUnit
}): React.JSX.Element | null {
  const justLogged = after === null ? null : <AfterSet after={after} log={null} />
  if (focus.kind === 'unavailable') {
    return (
      <>
        {justLogged}
        <Unavailable entry={focus.entry} unit={unit} />
      </>
    )
  }
  if (focus.kind === 'done') {
    return (
      <Stack gap="group" testID="day-done">
        <Text variant="heading">Every set of the day is logged.</Text>
        {justLogged}
        <ConfirmButton
          title="Finish session"
          kind="primary"
          icon="finish-session"
          busy={finishing}
          onConfirm={onFinish}
          testID="finish-session"
        />
      </Stack>
    )
  }
  // A day always has a focus or is done; nothing is in focus only without a plan.
  if (focus.kind === 'none') return null
  return <Focus focus={focus} full={full} sets={sets} after={after} unit={unit} />
}
