import {
  type Exercise,
  MISSING_EQUIPMENT,
  type Media,
  areaOfExercise,
  exerciseLoads,
  mainMuscles,
} from '@cedo/contract'
import { apiUrl } from '../api/http.ts'
import { ExerciseRow, type MetaPiece, VideoPlayer } from '../ui/index.ts'
import { useGroupName } from './group-name.ts'
import { pinnedPiece } from './placement.tsx'

/** A path the API answered — an upload's, relative to it — or a URL, made one the app can load. */
const loadable = (path: string | null): string | null => (path === null ? null : apiUrl(path))

/** An exercise this gym cannot do, flagged under its row: a list's, a plan's entry. */
export const missingEquipmentFlag = (doable: boolean): MetaPiece | undefined =>
  doable ? undefined : { text: MISSING_EQUIPMENT, icon: 'missing-equipment' }

/**
 * An exercise as a list shows it (#27) — the library, the picker: its area, its name, its main
 * muscles and where they are, then pinned, a tag of the list's, and the group that owns it (#47).
 */
export function ExerciseListRow({
  exercise,
  pinned = false,
  tag,
  picked,
  current,
  onPress,
  testID,
}: {
  readonly exercise: Exercise
  /** Said where the list offers a Pinned filter: the library. */
  readonly pinned?: boolean
  /** What the list says of it besides: a picker's "In this day". */
  readonly tag?: string | undefined
  readonly picked?: number | null | undefined
  readonly current?: boolean
  readonly onPress: () => void
  readonly testID: string
}): React.JSX.Element {
  const owningGroup = useGroupName()(exercise.ownerGroupId)
  // Not doable: said when the list holds everything, and in a plan, where it is never hidden (#35).
  const notes: MetaPiece[] = [
    ...pinnedPiece(pinned),
    ...(tag === undefined ? [] : [{ text: tag, tone: 'default' as const }]),
    ...(owningGroup === undefined
      ? []
      : [{ text: owningGroup, icon: 'groups' as const, testID: `${testID}-owner` }]),
  ]
  return (
    <ExerciseRow
      name={exercise.name}
      area={areaOfExercise(exercise)}
      loads={exerciseLoads(exercise.muscles)}
      muscles={mainMuscles(exercise.muscles)}
      notes={notes}
      flag={missingEquipmentFlag(exercise.doable)}
      picked={picked}
      current={current ?? false}
      onPress={onPress}
      testID={testID}
    />
  )
}

/** An exercise's video, played where it is shown (#27) — its page, How to. */
export function ExerciseVideo({
  video,
  label,
  look,
  testID,
}: {
  readonly video: Media
  readonly label: string
  readonly look?: 'picture' | 'button'
  readonly testID: string
}): React.JSX.Element {
  return (
    <VideoPlayer
      embedUrl={video.embedUrl}
      thumbnail={loadable(video.thumbnailUrl)}
      url={video.url}
      label={video.title === '' ? label : video.title}
      look={look}
      testID={testID}
    />
  )
}

export { loadable }
