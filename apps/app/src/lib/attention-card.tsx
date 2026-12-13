import {
  type LoggedExercise,
  type TrainingReview,
  driftLine,
  fallingLine,
  stallLine,
} from '@cedo/contract'
import { AreaTile, Card, Icon, type IconName, List, Row, Stack, Text } from '../ui/index.ts'
import { useWeightUnit } from './weight-unit.ts'

/** One kind of what needs attention: its glyph and name, what it means, and each lift. */
interface Concern {
  readonly title: string
  readonly icon: IconName
  readonly hint: string
  readonly rows: readonly { readonly exercise: LoggedExercise; readonly line: string }[]
}

/** What has stalled, is falling, or is getting harder — or that nothing is. */
export function Attention({ review }: { readonly review: TrainingReview }): React.JSX.Element {
  const unit = useWeightUnit()
  const concerns: Concern[] = [
    {
      title: 'Stalled',
      icon: 'stalled' as const,
      hint: 'The same top set, session after session: change something.',
      rows: review.stalled.map((s) => ({ exercise: s.exercise, line: stallLine(s, unit) })),
    },
    {
      title: 'Falling',
      icon: 'falling' as const,
      hint: 'Less each time: a lighter week may be due.',
      rows: review.falling.map((f) => ({ exercise: f.exercise, line: fallingLine(f, unit) })),
    },
    {
      title: 'Harder each time',
      icon: 'harder' as const,
      hint: 'The same set, with less left in reserve.',
      rows: review.effortDrift.map((d) => ({ exercise: d.exercise, line: driftLine(d, unit) })),
    },
  ].filter((c) => c.rows.length > 0)
  return (
    <Card title="Needs attention" testID="progress-attention">
      {/* With nothing logged, nothing is judged: "nothing has stalled" would be an all-clear for nothing. */}
      {review.adherence.sessions === 0 ? (
        <Text tone="muted">Log a few sessions, and what needs attention shows here.</Text>
      ) : concerns.length === 0 ? (
        <Text tone="muted">Nothing has stalled or slipped.</Text>
      ) : (
        <List spaced>
          {concerns.map((c) => (
            <ConcernPart key={c.title} concern={c} />
          ))}
        </List>
      )}
    </Card>
  )
}

/** One kind of concern, ruled from the next as a list's rows are. */
function ConcernPart({ concern }: { readonly concern: Concern }): React.JSX.Element {
  return (
    <Stack gap="label">
      <Stack gap="tight">
        <Stack direction="row" align="center" gap="label">
          <Icon name={concern.icon} size="small" tone="muted" />
          <Text variant="rowTitle">{concern.title}</Text>
        </Stack>
        <Text variant="caption" tone="muted">
          {concern.hint}
        </Text>
      </Stack>
      <Stack gap="tight">
        {concern.rows.map((r) => (
          <Row
            key={`${concern.title}-${r.exercise.name}`}
            lead={<AreaTile area={r.exercise.area} size="row" />}
            title={r.exercise.name}
            meta={[r.line]}
          />
        ))}
      </Stack>
    </Stack>
  )
}
