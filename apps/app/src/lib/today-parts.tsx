import { useRouter } from 'expo-router'
import {
  type NextDay,
  type SessionStart,
  type Today,
  type WorkoutSessionSummary,
  areaMix,
  bodyLoads,
  counted,
  plannedLine,
  sessionMeta,
  sessionName,
  weekStrip,
} from '@cedo/contract'
import {
  AreaLegend,
  AreaMix,
  AreaTile,
  BodyMap,
  Button,
  Card,
  Meta,
  NavButton,
  Stack,
  Text,
  WeekStrip,
} from '../ui/index.ts'
import { RunningClock } from './running-clock.tsx'
import { useWeightUnit } from './weight-unit.ts'

/**
 * Today's parts (#25): the week, then what to do now — the session in progress, else the next day
 * of the current workout. History by week is `history.tsx`. What is next and what counts are the server's
 * (`GET /today`) and the contract's (`week.ts`, `area.ts`); these only lay them out. See
 * docs/08-frontend.md, "Today", and docs/design/mocks/today.html.
 */

/** The week, then what to do now: the first things the screen says. */
export function Now({
  today,
  weekStart,
  onStart,
  busy,
}: {
  readonly today: Today
  readonly weekStart: string
  readonly onStart: (start: SessionStart) => void
  readonly busy: boolean
}): React.JSX.Element {
  const adHoc = { workoutId: null, dayId: null }
  return (
    <Stack gap="section">
      <ThisWeek week={today.week} weekStart={weekStart} />
      {today.inProgress === null ? (
        <Stack gap="group">
          {today.next === null ? (
            <NothingNext />
          ) : (
            <UpNextDay next={today.next} onStart={onStart} busy={busy} />
          )}
          <Button
            title="Log without a plan"
            kind="secondary"
            icon="add"
            onPress={() => {
              onStart(adHoc)
            }}
            testID="start-adhoc"
          />
        </Stack>
      ) : (
        <InProgress session={today.inProgress} />
      )}
    </Stack>
  )
}

/** A session in progress is the whole of what to do: how long it has run, and Resume. */
function InProgress({ session }: { readonly session: WorkoutSessionSummary }): React.JSX.Element {
  const router = useRouter()
  return (
    <Card testID="today-resume">
      <Stack gap="group">
        <Stack direction="row" gap="label" align="center">
          <Stack grow>
            <Text variant="label">In progress</Text>
          </Stack>
          <RunningClock startedAt={session.startedAt} variant="timer" tone="muted" />
        </Stack>
        <Stack gap="tight">
          <Text variant="dayTitle">{sessionName(session)}</Text>
          <Meta pieces={sessionMeta(session)} />
        </Stack>
        <Button
          title="Resume"
          icon="start"
          onPress={() => {
            router.push(`/today/session/${session.id}`)
          }}
          testID="resume-session"
        />
      </Stack>
    </Card>
  )
}

/**
 * The next day of the current workout: what it works — on the body, and by area — each exercise
 * and what it asks, and Start: one tap from opening the app to the first set.
 */
function UpNextDay({
  next,
  onStart,
  busy,
}: {
  readonly next: NextDay
  readonly onStart: (start: SessionStart) => void
  readonly busy: boolean
}): React.JSX.Element {
  const unit = useWeightUnit()
  const mix = areaMix(next.muscleSets)
  return (
    <Card testID="today-next">
      <Stack gap="group">
        <Stack gap="tight">
          <Text variant="meta" tone="muted">
            {`Next in ${next.workoutName}`}
          </Text>
          <Text variant="dayTitle" testID="today-next-day">
            {next.dayName}
          </Text>
        </Stack>
        {next.entries.length === 0 ? (
          <Text tone="muted">No exercises yet</Text>
        ) : (
          <>
            <Stack align="center">
              <BodyMap loads={bodyLoads(next.muscleSets)} label={`Muscles ${next.dayName} works`} />
            </Stack>
            <Stack gap="label">
              <AreaMix mix={mix} />
              <AreaLegend mix={mix} />
            </Stack>
            <Stack gap="group" testID="today-next-entries">
              {next.entries.map((entry) => (
                <Stack key={entry.entryId} direction="row" gap="group" align="center">
                  <AreaTile area={entry.area} />
                  <Stack grow>
                    <Text variant="rowTitle">{entry.name}</Text>
                    <Text variant="mono" tone="muted">
                      {plannedLine(entry, unit)}
                    </Text>
                  </Stack>
                </Stack>
              ))}
            </Stack>
          </>
        )}
        <Stack gap="group">
          <Button
            title={`Start ${next.dayName}`}
            icon="start"
            busy={busy}
            onPress={() => {
              onStart({ workoutId: next.workoutId, dayId: next.dayId })
            }}
            testID="today-start-next"
          />
          <NavButton
            title="Another day"
            href={`/workouts/${next.workoutId}`}
            kind="secondary"
            icon="swap-day"
            testID="today-other-day"
          />
        </Stack>
      </Stack>
    </Card>
  )
}

/** No current workout yet: where one comes from. */
function NothingNext(): React.JSX.Element {
  return (
    <Card testID="today-start">
      <Stack gap="group">
        <Stack gap="tight">
          <Text variant="heading">Nothing to follow yet</Text>
          <Text tone="muted">Start a day of a workout, and the next one waits here.</Text>
        </Stack>
        <NavButton title="Choose a workout" href="/workouts" kind="primary" />
      </Stack>
    </Card>
  )
}

/** The week so far: a mark per day, what each trained, today ringed, and how many sessions. */
function ThisWeek({
  week,
  weekStart,
}: {
  readonly week: Today['week']
  readonly weekStart: string
}): React.JSX.Element {
  return (
    <Stack gap="label">
      <Text variant="label" testID="today-week-count">
        {`${counted(week.length, 'session')} this week`}
      </Text>
      <WeekStrip days={weekStrip(new Date(weekStart), week, new Date())} testID="today-week" />
    </Stack>
  )
}
