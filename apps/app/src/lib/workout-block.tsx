import { AreaBlock, IconButton, PushedHeader } from '../ui/index.ts'
import { RunningClock } from './running-clock.tsx'
import { useWeightUnit } from './weight-unit.ts'
import { FocusTop, focusArea, loggingOf } from './workout-focus.tsx'
import type { Workout } from './workout-state.ts'

/**
 * The session in progress's block (#24): its header — back out of it, the day, the time since it
 * started, its menu — and the exercise in focus under it, on the exercise's area's colour. A
 * session has the app to itself: this stands where the dock or the sidebar would. Back leaves the
 * session in progress, the start button resuming it from any tab; only Finish, in the menu, ends it.
 */
export function SessionBlock({
  w,
  onBack,
}: {
  readonly w: Workout
  readonly onBack: () => void
}): React.JSX.Element | null {
  const unit = useWeightUnit()
  const { session } = w
  if (session.data === undefined) return null
  // Until the targets are read, a planned day's logger is not drawn: its block heads nothing yet.
  const waiting = w.day !== undefined && w.targets.data === undefined
  const logging = waiting ? null : loggingOf(w.view.focus)
  const area = focusArea(logging, w.picked)
  const ink = area !== null
  return (
    <AreaBlock area={area} testID="session-block">
      <PushedHeader
        title={titleOf(w)}
        onBack={onBack}
        backTestID="session-header-back"
        ink={ink}
        testID="session-header"
        action={
          <>
            <RunningClock
              startedAt={session.data.startedAt}
              variant="timer"
              tone={ink ? 'ink' : 'default'}
              testID="session-header-elapsed"
            />
            <IconButton
              name="more"
              label="Session menu"
              ink={ink}
              onPress={w.menu.show}
              testID="session-header-menu"
            />
          </>
        }
      />
      {logging === null ? null : (
        <FocusTop
          focus={logging}
          full={w.picked}
          sets={w.sets}
          unit={unit}
          ink={ink}
          onHowTo={(exercise, cue) => {
            w.setHowTo({ exercise, cue })
          }}
        />
      )}
    </AreaBlock>
  )
}

/** What a session is called in its header: its day's name, or "Session" without a plan. */
const titleOf = (w: Workout): string => w.day?.name ?? 'Session'

/** A finished session's header: a pushed screen's, its day's name — how long it took is under it (#25). */
export function FinishedHeader({
  w,
  onBack,
}: {
  readonly w: Workout
  readonly onBack: () => void
}): React.JSX.Element {
  return (
    <PushedHeader
      title={titleOf(w)}
      onBack={onBack}
      backTestID="session-header-back"
      testID="session-header"
    />
  )
}
