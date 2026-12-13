import {
  type MuscleRow,
  ReviewQuery,
  type TrainingReview,
  bodyLoads,
  counted,
  formatDay,
  muscleRows,
} from '@cedo/contract'
import {
  BodyMap,
  Card,
  type ChoiceOption,
  Choice,
  Columns,
  Icon,
  type IconName,
  List,
  Loaded,
  Meter,
  type QueryLike,
  Row,
  Stack,
  Text,
} from '../ui/index.ts'
import { Attention } from './attention-card.tsx'

/** Bodyweight over the same period (#42), read beside the review it is weighed against. */
export { BodyweightCard } from './bodyweight.tsx'

/**
 * The Progress tab's parts (#28): how consistently, what needs attention, which days, and the work
 * each muscle got — the review `GET /review` answers, laid out. Every number and word is the
 * contract's (`review.ts`); these only place them. See docs/08-frontend.md, "Progress".
 */

const PERIODS: readonly ChoiceOption<string>[] = [4, 8, 12].map((weeks) => ({
  value: String(weeks),
  label: `${String(weeks)} weeks`,
}))

/** The period a review starts on, in weeks: the review's own default, as the contract says it. */
export const FIRST_PERIOD = ReviewQuery.parse({}).weeks

/** How far back the review looks, in weeks. */
export function Period({
  weeks,
  onChange,
}: {
  readonly weeks: number
  readonly onChange: (weeks: number) => void
}): React.JSX.Element {
  return (
    <Choice
      options={PERIODS}
      value={String(weeks)}
      onChange={(chosen) => {
        onChange(Number(chosen))
      }}
      testID="progress-weeks"
    />
  )
}

/**
 * A review laid out — your own (#28), or an athlete's read by their coach (#30): the period, how
 * consistently, what needs attention and the work per muscle; beside them which days, then what
 * the page adds (`aside`) — bodyweight, notes. On a phone, one after the other.
 */
export function Review({
  query,
  period,
  aside,
  stacked = false,
  testID,
}: {
  readonly query: QueryLike<TrainingReview>
  /** Over the review: the period it covers, chosen. */
  readonly period: React.ReactNode
  readonly aside?: React.ReactNode
  /** One column on a desktop too: an athlete's, in the pane beside the athletes. */
  readonly stacked?: boolean
  readonly testID: string
}): React.JSX.Element {
  return (
    <Columns
      stacked={stacked}
      main={
        <Stack gap="section">
          {period}
          <Loaded query={query} testID={testID}>
            {(review) => (
              <>
                <Consistency review={review} />
                <Attention review={review} />
                <Muscles review={review} />
              </>
            )}
          </Loaded>
        </Stack>
      }
      side={
        <Stack gap="section">
          <Loaded query={query} testID={`${testID}-days`}>
            {(review) => <Days review={review} />}
          </Loaded>
          {aside}
        </Stack>
      }
    />
  )
}

/** One number of the period, and what it counts. */
const stat = (label: string, value: string, testID: string, icon?: IconName) => (
  <Stack gap="tight">
    <Stack direction="row" align="center" gap="tight">
      {icon === undefined ? null : <Icon name={icon} size="small" tone="muted" />}
      <Text variant="caption" tone="muted">
        {label}
      </Text>
    </Stack>
    <Text variant="number" testID={testID}>
      {value}
    </Text>
  </Stack>
)

/** Sessions a week, the streak, the longest gap, and when last. */
function Consistency({ review }: { readonly review: TrainingReview }): React.JSX.Element {
  const a = review.adherence
  return (
    <Card testID="progress-consistency">
      <Stack gap="group">
        <Stack direction="row" gap="section" wrap>
          {stat('A week', String(a.perWeek), 'progress-per-week')}
          {stat('Streak', counted(a.currentStreakDays, 'day'), 'progress-streak', 'streak')}
          {stat('Longest gap', counted(a.longestGapDays, 'day'), 'progress-gap')}
        </Stack>
        <Text tone="muted">
          {a.lastSessionAt === null
            ? 'Nothing logged in this period.'
            : `${counted(a.sessions, 'session')}, the last on ${formatDay(new Date(a.lastSessionAt))}`}
        </Text>
      </Stack>
    </Card>
  )
}

/** Each planned day of the workouts trained, and how often — a day never trained said so. */
function Days({ review }: { readonly review: TrainingReview }): React.JSX.Element | null {
  if (review.dayBalance.length === 0) return null
  return (
    <Card title="Days trained" testID="progress-days">
      <List>
        {review.dayBalance.map((d) => (
          <Row
            key={`${d.workout}-${d.day}`}
            title={d.day}
            meta={[d.workout]}
            trail={
              <Text variant="mark" tone={d.sessions === 0 ? 'danger' : 'default'}>
                {d.sessions === 0 ? 'Not trained' : counted(d.sessions, 'time')}
              </Text>
            }
          />
        ))}
      </List>
    </Card>
  )
}

/** The work each muscle got, against the period before, on the body; the ones that fell away apart. */
function Muscles({ review }: { readonly review: TrainingReview }): React.JSX.Element {
  const { top, declined } = muscleRows(review.muscleWork)
  const omitted = review.muscleWork.omitted
  return (
    <Card
      title="Work per muscle"
      hint={`Sets per muscle, against the ${counted(review.weeks, 'week')} before`}
      testID="progress-muscles"
    >
      {top.length === 0 ? (
        <Text tone="muted">No working sets in this period, or the one before.</Text>
      ) : (
        <Stack gap="group">
          <Stack align="center">
            <BodyMap
              loads={bodyLoads(review.muscleWork.worked)}
              label="Work per muscle this period"
            />
          </Stack>
          {top.map((m) => (
            <MuscleLine key={m.muscle} row={m} />
          ))}
          {omitted === 0 ? null : (
            <Text variant="caption" tone="faint">
              {`and ${counted(omitted, 'more muscle', 'more muscles')} with less`}
            </Text>
          )}
          {declined.length === 0 ? null : (
            <Stack gap="label" testID="progress-declined">
              <Text variant="label" tone="muted">
                Down sharply, half or less of the period before
              </Text>
              {declined.map((m) => (
                <MuscleLine key={m.muscle} row={m} />
              ))}
            </Stack>
          )}
        </Stack>
      )}
    </Card>
  )
}

/** A muscle's name, sets and change, and its bar — in red wherever it declined, top list or not. */
function MuscleLine({ row }: { readonly row: MuscleRow }): React.JSX.Element {
  return (
    <Stack gap="tight" testID={`progress-muscle-${row.muscle}`}>
      <Stack direction="row" align="baseline" gap="label">
        <Stack grow>
          <Text variant="label">{row.name}</Text>
        </Stack>
        <Text variant="mark">{row.sets}</Text>
        <Text variant="caption" tone={row.declined ? 'danger' : 'muted'}>
          {row.change}
        </Text>
      </Stack>
      <Meter share={row.share} declined={row.declined} />
    </Stack>
  )
}
