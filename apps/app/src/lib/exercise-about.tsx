import { useRouter } from 'expo-router'
import {
  type Exercise,
  type ExerciseHistory,
  MEDIA_KIND_LABELS,
  type TrackingMode,
  MISSING_EQUIPMENT,
  equipmentLine,
  equipmentName,
  exerciseLoads,
  formatDay,
  formatWorkedSets,
  musclesByLoad,
} from '@cedo/contract'
import {
  BodyMap,
  Card,
  Chip,
  List,
  Loaded,
  Meter,
  ProgressTrend,
  Prose,
  type QueryLike,
  Row,
  Stack,
  Text,
  Thumbnail,
} from '../ui/index.ts'
import { ExerciseVideo, loadable } from './exercise-media.tsx'
import { useWeightUnit } from './weight-unit.ts'

/**
 * The last few sessions for this exercise, on a card: the trend, then a row a session — its working
 * sets, its day, a personal best if it holds one. Rendered through `Loaded` so a failed history
 * request says so, rather than reading as "nothing logged yet" — which is a different fact entirely.
 */
export function RecentHistory({
  query,
  tracking,
  sessionHref,
}: {
  readonly query: QueryLike<ExerciseHistory>
  readonly tracking: TrackingMode
  /** Where one of its sessions opens: your own, or — read by their coach — an athlete's (#30). */
  readonly sessionHref: (sessionId: string) => string
}): React.JSX.Element {
  const router = useRouter()
  const unit = useWeightUnit()
  return (
    <Card testID="exercise-history">
      <Stack gap="group">
        <Text variant="heading">Recent history</Text>
        <Loaded query={query} testID="exercise-history">
          {(history) =>
            history.sessions.length === 0 ? (
              <Text tone="faint" variant="caption">
                Nothing logged yet.
              </Text>
            ) : (
              <Stack gap="group">
                <ProgressTrend history={history} testID="exercise-trend" />
                <List>
                  {history.sessions.map((entry) => (
                    <Row
                      key={entry.sessionId}
                      title={formatWorkedSets(entry.sets, tracking, unit)}
                      meta={[
                        formatDay(new Date(entry.performedAt)),
                        ...(entry.sets.some((s) => s.personalBest)
                          ? [
                              {
                                text: 'Personal best',
                                icon: 'personal-best' as const,
                                tone: 'best' as const,
                              },
                            ]
                          : []),
                      ]}
                      opens
                      onPress={() => {
                        router.push(sessionHref(entry.sessionId))
                      }}
                    />
                  ))}
                </List>
              </Stack>
            )
          }
        </Loaded>
      </Stack>
    </Card>
  )
}

/** A card of the exercise's page: its heading, and what it holds. */
function Part({
  title,
  aside,
  children,
  testID,
}: {
  readonly title: string
  readonly aside?: string
  readonly children: React.ReactNode
  readonly testID: string
}): React.JSX.Element {
  return (
    <Card testID={testID}>
      <Stack gap="group">
        <Stack direction="row" align="baseline" gap="label">
          <Stack grow>
            <Text variant="heading">{title}</Text>
          </Stack>
          {aside === undefined ? null : (
            <Text variant="caption" tone="muted">
              {aside}
            </Text>
          )}
        </Stack>
        {children}
      </Stack>
    </Card>
  )
}

/** What the exercise is: the muscles it loads, what it needs, how to do it, and media showing it. */
export function About({ exercise }: { readonly exercise: Exercise }): React.JSX.Element {
  return (
    <>
      <Part title="Muscles" aside="share of the load" testID="exercise-muscles">
        <Stack align="center">
          <BodyMap
            loads={exerciseLoads(exercise.muscles)}
            label={`Muscles ${exercise.name} works`}
          />
        </Stack>
        {musclesByLoad(exercise.muscles).map((m) => (
          <Stack key={m.name} gap="tight">
            <Stack direction="row" gap="label">
              <Stack grow>
                <Text variant="rowTitle">{m.name}</Text>
              </Stack>
              <Text variant="rowTitle">{`${String(m.loadPct)}%`}</Text>
            </Stack>
            <Meter share={m.loadPct / 100} />
          </Stack>
        ))}
      </Part>

      <Part title="Equipment" testID="exercise-equipment">
        {exercise.equipment === null || exercise.equipment.length === 0 ? (
          <Text>{equipmentLine(exercise.equipment)}</Text>
        ) : (
          <Stack direction="row" gap="label" wrap>
            {exercise.equipment.map((slug) => (
              <Chip key={slug} label={equipmentName(slug)} selected={false} />
            ))}
          </Stack>
        )}
        {exercise.doable ? null : (
          <Text variant="caption" tone="muted" testID="exercise-missing-equipment">
            {MISSING_EQUIPMENT}
          </Text>
        )}
      </Part>

      {exercise.instructions === '' ? null : (
        <Part title="How to" testID="exercise-instructions">
          <Prose text={exercise.instructions} />
        </Part>
      )}

      {exercise.media.length === 0 ? null : (
        <Part title="Media" testID="exercise-media">
          {exercise.media.map((m) =>
            m.kind === 'video_link' ? (
              // Played where it is shown (#27): the provider is asked only once it is tapped.
              <ExerciseVideo
                key={m.id}
                video={m}
                label={`${exercise.name}, video`}
                testID={`exercise-video-${m.id}`}
              />
            ) : (
              <Thumbnail
                key={m.id}
                uri={loadable(m.url) ?? m.url}
                label={m.title === '' ? `${exercise.name}, ${MEDIA_KIND_LABELS[m.kind]}` : m.title}
              />
            ),
          )}
        </Part>
      )}
    </>
  )
}
