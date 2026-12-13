import { useCallback, useRef, useState } from 'react'
import { useFocusEffect, useRouter } from 'expo-router'
import {
  type Athlete,
  ageLine,
  bodyLoads,
  sessionMeta,
  sessionName,
  sharedThroughNames,
} from '@cedo/contract'
import {
  BodyMap,
  Card,
  Empty,
  Icon,
  Loaded,
  Meta,
  type MetaPiece,
  Screen,
  Stack,
  Text,
} from '../ui/index.ts'
import {
  useAthleteHistory,
  useAthleteReview,
  useAthleteTrainingNow,
  useAthletes,
  useReadAthleteAgain,
} from '../api/athlete-queries.ts'
import { athleteSession } from './addresses.ts'
import { AthleteEquipmentCard } from './athlete-equipment.tsx'
import { Notes } from './athlete-notes.tsx'
import { BodyweightCard, FIRST_PERIOD, Period, Review } from './progress-parts.tsx'
import { PagedHistory } from './history.tsx'

/**
 * An athlete's training, read by their coach (#30): the session they are in now, their Progress as
 * they read it themselves, and their history by week — read-only, nothing on it to press that would
 * change it. Their notes and weigh-ins are the exception: a coach writes those too (#41, #42). A
 * screen of its own on a phone; on a desktop, the pane beside the athletes, in one column. Read
 * again each time the coach comes back to it, never polled. See docs/08-frontend.md, "The coach's
 * view".
 */
export function AthleteView({
  id,
  pane = false,
  onBack,
}: {
  readonly id: string
  readonly pane?: boolean
  /** Back to the athletes, on a phone: an installed app has no browser Back. */
  readonly onBack?: () => void
}): React.JSX.Element {
  const athletes = useAthletes()
  const athlete = athletes.data?.find((a) => a.user.id === id)
  const [weeks, setWeeks] = useState(FIRST_PERIOD)
  const shared = athlete !== undefined
  const review = useAthleteReview(id, weeks, shared)
  const age = review.data?.age ?? null
  const history = useAthleteHistory(id, shared)
  useReadAgainOnReturn(id)

  const contents = shared ? (
    <Stack gap="section">
      <TrainingNow id={id} />
      <Stack gap="group">
        <Review
          query={review}
          period={
            <Stack gap="label">
              <Text variant="heading">Progress</Text>
              <Period weeks={weeks} onChange={setWeeks} />
            </Stack>
          }
          stacked={pane}
          aside={<BodyweightCard athleteId={id} weeks={weeks} testID="athlete-bodyweight" />}
          testID="athlete-progress"
        />
      </Stack>
      <AthleteEquipmentCard id={id} />
      <Notes athleteId={id} testID="athlete-notes" />
      <PagedHistory history={history} sessionHref={athleteSession(id)} testID="athlete-history" />
    </Stack>
  ) : athletes.data === undefined ? (
    <Loaded query={athletes} testID="athlete">
      {() => null}
    </Loaded>
  ) : (
    // Stopped sharing, left, or never did: their training is not the reader's to see.
    <Empty
      title="Not shared with you"
      detail="They no longer share their training with a group you run."
      testID="athlete-gone"
    />
  )

  if (pane) {
    return (
      <Stack gap="group" testID="athlete-pane">
        <Stack gap="tight">
          <Text variant="title">{athlete?.user.displayName ?? ''}</Text>
          {athlete === undefined ? null : (
            <Meta pieces={sharedThrough(athlete, age)} testID="athlete-about" />
          )}
        </Stack>
        {contents}
      </Stack>
    )
  }
  return (
    <Screen title={athlete?.user.displayName ?? ''} onBack={onBack} wide testID="athlete-screen">
      {athlete === undefined ? null : (
        <Meta pieces={sharedThrough(athlete, age)} testID="athlete-about" />
      )}
      {contents}
    </Screen>
  )
}

/** Their reads again each time the page is come back to — not the first time: just read. */
function useReadAgainOnReturn(id: string): void {
  const readAgain = useReadAthleteAgain(id)
  const first = useRef(true)
  useFocusEffect(
    useCallback(() => {
      if (first.current) first.current = false
      else void readAgain()
    }, [readAgain]),
  )
}

/**
 * `@sam`, `through Squad`, `36 this year`: who they are, the groups they share their training
 * through, and their age once they have said the year they were born (#42) — as the review says it.
 */
const sharedThrough = (athlete: Athlete, age: number | null): MetaPiece[] => [
  `@${athlete.user.username}`,
  { text: `through ${sharedThroughNames(athlete)}`, icon: 'groups' },
  ...(age === null ? [] : [{ text: ageLine(age), icon: 'year-of-birth' as const }]),
]

/** The session they are in, if they are: a card that opens its sets so far, what it worked lit. */
function TrainingNow({ id }: { readonly id: string }): React.JSX.Element {
  const router = useRouter()
  return (
    <Loaded query={useAthleteTrainingNow(id)} testID="athlete-now">
      {(page) => {
        const session = page.items[0]
        if (session === undefined) return null
        const name = sessionName(session)
        return (
          <Card
            onPress={() => {
              router.push(athleteSession(id)(session.id))
            }}
            testID="athlete-training-now"
          >
            <Stack direction="row" align="center" gap="label">
              <Stack grow gap="tight">
                <Text variant="rowTitle">Training now</Text>
                <Text variant="titleCompact">{name}</Text>
                <Meta pieces={sessionMeta(session)} />
              </Stack>
              <BodyMap
                loads={bodyLoads(session.muscleSets)}
                size="card"
                label={`Muscles ${name} has worked so far`}
              />
              <Icon name="chevron" tone="muted" />
            </Stack>
          </Card>
        )
      }}
    </Loaded>
  )
}
