import { useLocalSearchParams } from 'expo-router'
import { useGoBack } from '../../../../src/lib/use-go-back.ts'
import { Button, ErrorNotice, Screen, Spinner } from '../../../../src/ui/index.ts'
import { ExercisePicker } from '../../../../src/lib/exercise-picker.tsx'
import { sessionColumns } from '../../../../src/lib/workout.tsx'
import { FinishedHeader, SessionBlock } from '../../../../src/lib/workout-block.tsx'
import { useWorkout } from '../../../../src/lib/workout-state.ts'
import { useRestAlertEnded } from '../../../../src/lib/rest-alert-device.ts'
import { ApiError } from '../../../../src/api/errors.ts'
import { HowTo, WorkoutMenu } from '../../../../src/lib/workout-sheets.tsx'

/**
 * The workout (#24): one exercise at a time on its area's colour, its next set large under the
 * thumb, the day below, the session's own header in its block in place of the dock or the sidebar;
 * once finished, what it came to under a pushed screen's header. Every rule is the
 * contract's `session-flow`; `useWorkout` reads and writes. See docs/08-frontend.md, "The workout
 * screen".
 */
export default function LiveSession(): React.JSX.Element {
  // `[id]`, not `[sessionId]`: route filenames are kebab-case like every other file.
  const { id } = useLocalSearchParams<{ id: string }>()
  const goBack = useGoBack('/today')
  const w = useWorkout(id ?? '')
  const { session } = w
  // Finished — or deleted, from another device or by the AI: no rest runs on it.
  useRestAlertEnded(
    w.id,
    w.ended || (session.error instanceof ApiError && session.error.status === 404),
  )

  if (session.error !== null) {
    return (
      <Screen testID="session-screen">
        <ErrorNotice message={session.error.message} />
      </Screen>
    )
  }
  if (session.isPending) return <Spinner testID="session-loading" />
  if (w.picking || w.opensOnPicker) {
    return <ExercisePicker onCancel={w.cancelPicking} onPick={w.pick} already={w.inSession} />
  }

  return (
    <Screen
      testID="session-screen"
      block={w.ended ? undefined : <SessionBlock w={w} onBack={goBack} />}
      ownHeading={w.ended ? <FinishedHeader w={w} onBack={goBack} /> : undefined}
      footer={
        w.ended ? (
          <Button title="Done" kind="secondary" onPress={goBack} testID="leave-session" />
        ) : undefined
      }
      columns={sessionColumns(w)}
    >
      <WorkoutMenu
        open={w.menu.open}
        onClose={w.menu.hide}
        ended={w.ended}
        workoutNotes={w.plan?.reachable === true ? w.plan.workoutNotes : null}
        notes={session.data.notes}
        onSaveNotes={w.saveNotes}
        onFinish={w.finish}
        busy={w.busy}
        error={w.refused}
      />
      <HowTo
        exercise={w.howTo?.exercise ?? null}
        cue={w.howTo?.cue ?? null}
        onClose={() => {
          w.setHowTo(null)
        }}
      />
    </Screen>
  )
}
