import { useLocalSearchParams } from 'expo-router'
import { Loaded, Screen, Stack } from '../../../../../src/ui/index.ts'
import { useExercise } from '../../../../../src/api/queries.ts'
import { useAthleteExerciseHistory, useAthletes } from '../../../../../src/api/athlete-queries.ts'
import { athleteSession } from '../../../../../src/lib/addresses.ts'
import { RecentHistory } from '../../../../../src/lib/exercise-about.tsx'
import { ExerciseIdentity } from '../../../../../src/lib/exercise-head.tsx'
import { useGoBack } from '../../../../../src/lib/use-go-back.ts'

/**
 * An athlete's history of one exercise, read by their coach (#30): what it is, whose history it is,
 * its trend and their sessions of it. Only of an exercise the coach can see — one they cannot has
 * no name, and no way here. No Pin, Edit or Duplicate: this is the athlete's, read.
 */
export default function AthleteExercise(): React.JSX.Element {
  const { id = '', exercise: exerciseId = '' } = useLocalSearchParams<{
    id: string
    exercise: string
  }>()
  const goBack = useGoBack(`/athletes/${id}`)
  const history = useAthleteExerciseHistory(id, exerciseId)
  const athlete = useAthletes().data?.find((a) => a.user.id === id)
  return (
    <Loaded query={useExercise(exerciseId)} testID="athlete-exercise">
      {(data) => (
        <Screen title={data.name} onBack={goBack} testID="athlete-exercise-screen">
          <Stack gap="section">
            <ExerciseIdentity
              exercise={data}
              pieces={
                athlete === undefined ? [] : [{ text: athlete.user.displayName, icon: 'athletes' }]
              }
            />
            <RecentHistory
              query={history}
              tracking={data.tracking}
              sessionHref={athleteSession(id)}
            />
          </Stack>
        </Screen>
      )}
    </Loaded>
  )
}
