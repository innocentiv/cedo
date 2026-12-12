import { useRouter } from 'expo-router'
import { elapsedS, formatDuration, sessionName, startOfWeek } from '@cedo/contract'
import { useStartSession, useToday } from '../api/queries.ts'
import { Text } from '../ui/index.ts'
import { ownSession } from './addresses.ts'
import { useNow } from './use-now.ts'
import { useSubmit } from './use-submit.ts'

/** What the start button says, and does: resume, start the next day, or choose what to follow. */
export interface ShellStart {
  readonly label: string
  /** The running session's clock, while one runs: its own part, so only it redraws each second. */
  readonly clock: React.ReactNode
  readonly busy: boolean
  readonly onPress: () => void
  /** Why the next day did not start, said beside the button. */
  readonly error: string | null
  /**
   * The address of the session running — null with none, undefined until Today has answered —
   * which has the app to itself (#24).
   */
  readonly session: string | null | undefined
}

/** A running session's clock, ticking on its own. */
function RunningClock({ startedAt }: { readonly startedAt: string }): React.JSX.Element {
  const now = useNow(true)
  return (
    <Text variant="clock" tone="onAccent">
      {formatDuration(elapsedS(startedAt, now))}
    </Text>
  )
}

/**
 * The start button's one rule (docs/design/README.md, "Navigation"): a session running, it resumes
 * it — on this device or another; else it starts the next day of the current workout, as Today's
 * Start does; with nothing to follow, it opens the workouts to choose one. Read from Today's own
 * answer (`GET /today`), so the two never disagree; asked once someone is signed in.
 */
export function useShellStart(signedIn: boolean): ShellStart {
  const router = useRouter()
  const read = useToday(startOfWeek(new Date()).toISOString(), signedIn)
  const start = useStartSession()
  const { submit, busy, error } = useSubmit()
  const today = read.data
  if (today === undefined) {
    // Not answered yet: inert, rather than a guess. Not answered at all: the workouts, where any
    // day can be started — Today says why it could not be read.
    return read.isError
      ? choose(() => router.push('/workouts'))
      : {
          label: 'Start',
          clock: null,
          busy: true,
          onPress: NOTHING,
          error: null,
          session: undefined,
        }
  }
  const running = today.inProgress
  if (running !== null) {
    return {
      label: `Resume ${sessionName(running)}`,
      clock: <RunningClock startedAt={running.startedAt} />,
      busy: false,
      onPress: () => {
        router.push(ownSession(running.id))
      },
      error: null,
      session: ownSession(running.id),
    }
  }
  const next = today.next
  if (next === null) return choose(() => router.push('/workouts'))
  return {
    label: `Start ${next.dayName}`,
    clock: null,
    busy,
    onPress: () => {
      void submit(async () => {
        const session = await start.mutateAsync({ workoutId: next.workoutId, dayId: next.dayId })
        router.push(ownSession(session.id))
      })
    },
    error,
    session: null,
  }
}

const NOTHING = (): void => undefined

/** Nothing to follow — or no answer to say what — so the workouts, to choose one. */
const choose = (onPress: () => void): ShellStart => ({
  label: 'Choose a workout',
  clock: null,
  busy: false,
  onPress,
  error: null,
  session: null,
})
