import { useLocalSearchParams } from 'expo-router'
import { formatDay, openedSessionName } from '@cedo/contract'
import { Loaded, Meta, PushedHeader, Screen } from '../../../../../src/ui/index.ts'
import { useAthlete, useAthleteSession } from '../../../../../src/api/athlete-queries.ts'
import { athleteExercise } from '../../../../../src/lib/addresses.ts'
import { SetsByExercise } from '../../../../../src/lib/session-parts.tsx'
import { RunningClock } from '../../../../../src/lib/running-clock.tsx'
import { useGoBack } from '../../../../../src/lib/use-go-back.ts'
import { FinishedSummary, ReadNotes } from '../../../../../src/lib/workout-summary.tsx'

/**
 * One of an athlete's sessions, read by their coach (#30): whose and which day, under its name;
 * what it came to once finished, or the sets so far while they are training — read each time it is
 * opened, never polled — and their notes, beside the sets by exercise. An exercise opens their
 * history of it. Read-only: nothing here changes their training.
 */
export default function AthleteSession(): React.JSX.Element {
  // `[session]`, not `[sessionId]`: route filenames are kebab-case, and `[id]` is the athlete.
  const { id = '', session: sessionId = '' } = useLocalSearchParams<{
    id: string
    session: string
  }>()
  const goBack = useGoBack(`/athletes/${id}`)
  const athlete = useAthlete(id)
  return (
    <Loaded query={useAthleteSession(id, sessionId)} testID="athlete-session">
      {(data) => (
        <Screen
          testID="athlete-session-screen"
          ownHeading={
            <PushedHeader
              title={openedSessionName(data)}
              onBack={goBack}
              backTestID="athlete-session-header-back"
              testID="athlete-session-header"
              action={
                <RunningClock
                  startedAt={data.startedAt}
                  endedAt={data.endedAt}
                  variant="timer"
                  tone="muted"
                />
              }
            />
          }
          columns={{
            main: (
              <>
                <Meta
                  pieces={[
                    ...(athlete === undefined
                      ? []
                      : [{ text: athlete.user.displayName, icon: 'athletes' as const }]),
                    formatDay(new Date(data.startedAt)),
                  ]}
                  testID="athlete-session-about"
                />
                {data.endedAt === null ? null : <FinishedSummary session={data} dated={false} />}
                <ReadNotes notes={data.notes} />
              </>
            ),
            side: <SetsByExercise logs={data.logs} historyHref={athleteExercise(id)} />,
          }}
        />
      )}
    </Loaded>
  )
}
