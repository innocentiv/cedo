import {
  type SessionDetail,
  areaMix,
  areaOfExercise,
  bodyLoads,
  exerciseName,
  formatDay,
  formatDuration,
  formatEffort,
  muscleBars,
  personalBestsLabel,
  personalBestsName,
  sessionSummary,
} from '@cedo/contract'
import {
  AreaLegend,
  AreaMix,
  AreaTile,
  BodyMap,
  Card,
  MuscleBars,
  Prose,
  Row,
  Stack,
  Stats,
  Text,
  useLayout,
} from '../ui/index.ts'
import { useWeightUnit } from './weight-unit.ts'
import { WrittenNotes } from './written-notes.tsx'

/**
 * What a finished session came to (#24): how long it took, its working sets and personal bests, what
 * it worked — the body, the muscles most worked, its areas — and its bests by name; shown once it is
 * finished, and whenever it is opened again from history (#25). The numbers are the contract's
 * `sessionSummary`, and the server's `muscleSets`.
 */
export function FinishedSummary({
  session,
  dated = true,
}: {
  readonly session: SessionDetail
  /** Its day over its numbers — but where the page says it already: an athlete's, under their name. */
  readonly dated?: boolean
}): React.JSX.Element {
  const summary = sessionSummary(session)
  const bests = summary.personalBests.length
  return (
    <Stack gap="section" testID="session-finished">
      <Stack gap="label">
        {dated ? (
          <Text variant="label" tone="muted">
            {formatDay(new Date(session.startedAt))}
          </Text>
        ) : null}
        <Stats
          stats={[
            {
              value: summary.durationS === null ? '—' : formatDuration(summary.durationS),
              label: 'Time',
              testID: 'session-finished-time',
            },
            {
              value: String(summary.workingSets),
              label: 'Working sets',
              testID: 'session-finished-sets',
            },
            ...(bests === 0
              ? []
              : [
                  {
                    value: String(bests),
                    label: personalBestsName(bests),
                    icon: 'personal-best' as const,
                    tone: 'best' as const,
                  },
                ]),
          ]}
        />
      </Stack>
      <Worked session={session} />
      <Bests session={session} />
    </Stack>
  )
}

/** What it worked: the body lit, the muscles most worked, and its areas. Nothing, for no sets. */
function Worked({ session }: { readonly session: SessionDetail }): React.JSX.Element | null {
  const wide = useLayout() === 'tablet'
  const sets = session.muscleSets
  if (sets.length === 0) return null
  const mix = areaMix(sets)
  return (
    <Card>
      <Stack gap="group">
        <Stack
          direction={wide ? 'row' : 'column'}
          align={wide ? 'center' : 'stretch'}
          gap="section"
        >
          <Stack align="center">
            <BodyMap loads={bodyLoads(sets)} label="Muscles the session worked" />
          </Stack>
          <Stack grow gap="label">
            <Text variant="fieldLabel" tone="muted">
              Working sets per muscle
            </Text>
            <MuscleBars bars={muscleBars(sets)} testID="session-finished-muscles" />
          </Stack>
        </Stack>
        <AreaMix mix={mix} />
        <AreaLegend mix={mix} />
      </Stack>
    </Card>
  )
}

/** Its personal bests, each by its exercise and what was done. Nothing, for none. */
function Bests({ session }: { readonly session: SessionDetail }): React.JSX.Element | null {
  const unit = useWeightUnit()
  const { personalBests } = sessionSummary(session)
  const label = personalBestsLabel(personalBests.length)
  if (label === null) return null
  return (
    <Stack gap="label" testID="session-finished-bests">
      <Text variant="heading">{label}</Text>
      {personalBests.map((log) => (
        <Row
          key={log.id}
          lead={<AreaTile area={areaOfExercise(log.exercise)} />}
          title={exerciseName(log.exercise)}
          meta={[
            {
              text: formatEffort(log, log.exercise?.tracking ?? null, unit),
              icon: 'personal-best',
              tone: 'best',
            },
          ]}
        />
      ))}
    </Stack>
  )
}

/** A session's notes, read — by their coach (#30), who writes none of them. Nothing, for none. */
export function ReadNotes({ notes }: { readonly notes: string | null }): React.JSX.Element | null {
  if (notes === null) return null
  return (
    <Stack gap="label">
      <Text variant="heading">Notes</Text>
      <Prose text={notes} testID="session-notes-read" />
    </Stack>
  )
}

/**
 * A finished session's notes, written where they are read (#25): a journal of how it went, read
 * first and written on request (#51), kept as the field is left — no Save, as in the session's menu
 * while it runs.
 */
export function SessionNotes({
  notes,
  onSave,
}: {
  readonly notes: string | null
  readonly onSave: (notes: string | null) => Promise<void>
}): React.JSX.Element {
  return (
    <Stack gap="label">
      <Text variant="heading">Notes</Text>
      <WrittenNotes
        notes={notes}
        onKeep={(kept) => {
          void onSave(kept)
        }}
        canEdit
        placeholder="How it went, what to change"
        testID="session-notes"
      />
    </Stack>
  )
}
