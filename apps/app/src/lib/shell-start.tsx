import { useRouter } from 'expo-router'
import { elapsedS, formatDuration, sessionName, startOfWeek } from '@cedo/contract'
import { useStartSession, useToday } from '../api/queries.ts'
import { Text } from '../ui/index.ts'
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
  const today = useToday(startOfWeek(new Date()).toISOString(), signedIn).data
  const start = useStartSession()
  const { submit, busy, error } = useSubmit()
  const running = today?.inProgress ?? null
  if (running !== null) {
    return {
      label: `Resume ${sessionName(running)}`,
      clock: <RunningClock startedAt={running.startedAt} />,
      busy: false,
      onPress: () => {
        router.push(`/today/session/${running.id}`)
      },
      error: null,
    }
  }
  const next = today?.next ?? null
  if (next === null) {
    return {
      label: today === undefined ? 'Start' : 'Choose a workout',
      clock: null,
      busy: false,
      onPress: () => {
        router.push(today === undefined ? '/today' : '/workouts')
      },
      error: null,
    }
  }
  return {
    label: `Start ${next.dayName}`,
    clock: null,
    busy,
    onPress: () => {
      void submit(async () => {
        const session = await start.mutateAsync({ workoutId: next.workoutId, dayId: next.dayId })
        router.push(`/today/session/${session.id}`)
      })
    },
    error,
  }
}
