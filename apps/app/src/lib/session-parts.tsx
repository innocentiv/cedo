import { Fragment, useState } from 'react'
import { useRouter } from 'expo-router'
import type { SessionDay, SessionExercise, SetLog, WeightUnit } from '@cedo/contract'
import {
  areaOfExercise,
  byExercise,
  effortPieces,
  exerciseName,
  exerciseOfSet,
  loggedTitle,
} from '@cedo/contract'
import type { SessionSets } from '../api/pending.ts'
import { useWeightUnit } from './weight-unit.ts'
import { AreaTile, Icon, Row, SetRow, Stack, Text } from '../ui/index.ts'
import { FixSet } from './fix-set.tsx'

/** The pieces the live session screen is assembled from, so the route itself stays control flow. */

/**
 * The plan behind a session is out of the reader's reach — they left the group it lives in, as the
 * server decides it (`SessionPlan`). Said in one line, above a session that stays fully usable: the
 * session is theirs either way.
 */
export function PlanUnavailable(): React.JSX.Element {
  return (
    <Text tone="danger" testID="session-plan-unavailable">
      The plan behind this session is unavailable. Your sets are kept, and you can still log and
      finish.
    </Text>
  )
}

/**
 * Sets logged but not yet sent, shown as soon as logged: a set not sent must not look like a set
 * not logged (#9). When one is held up — no signal, or an answer lost on the way back — the screen
 * asks for the app to stay open: they are kept in memory, and sent in order when the signal
 * returns. Not undoable until sent: there is nothing on the server to take back yet. Named as the
 * set just logged is (`exerciseOfSet`), since the server has not named them yet.
 */
export function UnsentSets({
  sets: { unsent, heldUp },
  day,
  adHoc,
}: {
  readonly sets: Pick<SessionSets, 'unsent' | 'heldUp'>
  readonly day: SessionDay | undefined
  readonly adHoc: readonly SessionExercise[]
}): React.JSX.Element | null {
  const unit = useWeightUnit()
  if (unsent.length === 0) return null
  const count = `${unsent.length} ${unsent.length === 1 ? 'set' : 'sets'}`
  return (
    <Stack gap="label" testID="session-unsent">
      {heldUp ? (
        <Text variant="label" tone="accent">
          {`Keep cedo open — ${count} will be sent when the signal is back.`}
        </Text>
      ) : null}
      {unsent.map(({ input, key }) => {
        const exercise = exerciseOfSet(day ?? null, adHoc, input)
        return (
          <Row
            key={key}
            box="lined"
            lead={<AreaTile area={areaOfExercise(exercise)} size="chip" />}
            title={exerciseName(exercise)}
            meta={['Not sent yet', ...setPieces(input, exercise?.tracking ?? null, unit)]}
            testID={`unsent-set-${key}`}
          />
        )
      })}
    </Stack>
  )
}

/** A set's effort, the piece read first, apart from what follows it: its reserve. */
function effortAndRest(
  set: Parameters<typeof effortPieces>[0],
  tracking: Parameters<typeof effortPieces>[1],
  unit: WeightUnit,
): { readonly effort: string; readonly rest: string[] } {
  const [effort = '', ...rest] = effortPieces(set, tracking, unit)
  return { effort, rest }
}

/** A set's effort in chalk, then its reserve, muted. */
function setPieces(
  set: Parameters<typeof effortPieces>[0],
  tracking: Parameters<typeof effortPieces>[1],
  unit: WeightUnit,
) {
  const { effort, rest } = effortAndRest(set, tracking, unit)
  return [{ text: effort, tone: 'default' } as const, ...rest]
}

/**
 * Which set of a list is open to be fixed, below its row (#63): one at a time, by id — so it shows
 * the set as read again after a fix, and closes once the set is removed. Tapping it again closes
 * it.
 */
function useOpenSet() {
  const [open, setOpen] = useState<string | null>(null)
  return {
    isOpen: (log: SetLog) => open === log.id,
    toggle: (log: SetLog) => {
      setOpen((now) => (now === log.id ? null : log.id))
    },
    close: () => {
      setOpen(null)
    },
  }
}

/**
 * What has actually been done this session in progress, and where any of it is fixed (#63): a set
 * tapped opens right below itself to be corrected or removed — apart from the set being logged and
 * its rest, which take back only the set just logged. Once finished, its sets read back by exercise
 * instead (`SetsByExercise`), and are fixed the same way.
 */
export function LoggedSets({
  sessionId,
  logs,
}: {
  readonly sessionId: string
  /**
   * Each log names its exercise and how it is measured, as far as the caller can still see it —
   * so a weighted pull-up's "+20 kg" reads as added weight even after a reload, or once its plan is
   * out of reach, where the screen used to fall back to a 20 kg lift.
   */
  readonly logs: readonly SetLog[]
}): React.JSX.Element | null {
  const unit = useWeightUnit()
  const fixing = useOpenSet()
  if (logs.length === 0) return null
  return (
    <Stack gap="label" testID="session-logs">
      <Stack gap="tight">
        <Text variant="heading">This session</Text>
        <Text variant="meta" tone="muted">
          Tap a set to correct or remove it.
        </Text>
      </Stack>
      {logs.map((log) => (
        <Fragment key={log.id}>
          <Row
            box={fixing.isOpen(log) ? 'ringed' : 'lined'}
            lead={<AreaTile area={areaOfExercise(log.exercise)} size="chip" />}
            title={exerciseName(log.exercise)}
            meta={[
              log.isWarmup
                ? { text: loggedTitle(log, logs), icon: 'warm-up' }
                : loggedTitle(log, logs),
              ...setPieces(log, log.exercise?.tracking ?? null, unit),
            ]}
            trail={
              log.personalBest ? (
                <Icon name="personal-best" tone="best" size="inline" said="A personal best" />
              ) : null
            }
            onPress={() => {
              fixing.toggle(log)
            }}
            testID={`logged-set-${log.id}`}
          />
          {fixing.isOpen(log) ? (
            <FixSet sessionId={sessionId} log={log} onDone={fixing.close} />
          ) : null}
        </Fragment>
      ))}
    </Stack>
  )
}

/**
 * A finished session's sets by exercise (#25), each exercise once in the order first done: how it
 * is read back. Its personal bests marked green, as they are judged now. Each set opens right below
 * itself to be fixed (#31, #63) where the reader may fix it — their own, `sessionId` given; a
 * coach's view reads them only.
 */
export function SetsByExercise({
  logs,
  historyHref,
  sessionId,
}: {
  readonly logs: readonly SetLog[]
  /** The session whose sets these are, when the reader may fix them. */
  readonly sessionId?: string
  /**
   * Where an exercise's history is, opened from its name — read by a coach (#30), whose session page
   * is the way into an athlete's history. Never for an exercise the reader cannot see: no name.
   */
  readonly historyHref?: (exerciseId: string) => string
}): React.JSX.Element {
  const unit = useWeightUnit()
  const router = useRouter()
  const fixing = useOpenSet()
  return (
    <Stack gap="section" testID="session-logs">
      {byExercise(logs).map((sets) => (
        <Stack key={sets[0]?.exerciseId} gap="label">
          {historyHref === undefined || sets[0]?.exercise == null ? (
            <Row
              lead={<AreaTile area={areaOfExercise(sets[0]?.exercise ?? null)} size="chip" />}
              title={exerciseName(sets[0]?.exercise ?? null)}
            />
          ) : (
            <Row
              lead={<AreaTile area={areaOfExercise(sets[0].exercise)} size="chip" />}
              title={exerciseName(sets[0].exercise)}
              trail={
                <Text variant="meta" tone="muted">
                  History
                </Text>
              }
              opens
              onPress={() => {
                router.push(historyHref(sets[0]?.exerciseId ?? ''))
              }}
              testID={`exercise-history-of-${sets[0].exerciseId}`}
            />
          )}
          {sets.map((log) => (
            <Fragment key={log.id}>
              <SetRow
                label={loggedTitle(log, logs)}
                warmup={log.isWarmup}
                {...effortAndRest(log, log.exercise?.tracking ?? null, unit)}
                best={log.personalBest}
                open={fixing.isOpen(log)}
                onPress={
                  sessionId === undefined
                    ? undefined
                    : () => {
                        fixing.toggle(log)
                      }
                }
                testID={`logged-set-${log.id}`}
              />
              {sessionId !== undefined && fixing.isOpen(log) ? (
                <FixSet sessionId={sessionId} log={log} onDone={fixing.close} />
              ) : null}
            </Fragment>
          ))}
        </Stack>
      ))}
    </Stack>
  )
}
