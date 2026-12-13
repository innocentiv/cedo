import { useRouter } from 'expo-router'
import {
  type WorkoutSessionSummary,
  bodyLoads,
  byWeek,
  personalBestsLabel,
  sessionMeta,
  sessionName,
} from '@cedo/contract'
import type { UseInfiniteQueryResult } from '@tanstack/react-query'
import { BodyMap, Button, Empty, List, Loaded, Row, Stack, Text } from '../ui/index.ts'

/**
 * History by week (#25), your own on Today or an athlete's read by their coach (#30): each finished
 * session its name, its meta, its personal bests, and what it worked on the body.
 */

/** One finished session: its name, its meta, its bests, and what it worked on the body. */
function SessionRow({
  session,
  onPress,
}: {
  readonly session: WorkoutSessionSummary
  readonly onPress: () => void
}): React.JSX.Element {
  const name = sessionName(session)
  const bests = personalBestsLabel(session.personalBests)
  return (
    <Row
      title={name}
      meta={sessionMeta(session)}
      note={bests === null ? undefined : { text: bests, icon: 'personal-best', tone: 'best' }}
      trail={
        <BodyMap
          loads={bodyLoads(session.muscleSets)}
          size="card"
          label={`Muscles ${name} worked`}
        />
      }
      opens
      onPress={onPress}
      testID={`session-row-${session.id}`}
    />
  )
}

/** Finished sessions, newest first, by week: each its day, how long, its sets, and its bests. */
function History({
  sessions,
  older,
  sessionHref,
}: {
  readonly sessions: readonly WorkoutSessionSummary[]
  /** Where one opens: your own, or — read by their coach — an athlete's (#30). */
  readonly sessionHref: (sessionId: string) => string
  /** The next page of older sessions, while there is one. */
  readonly older: { readonly load: () => void; readonly busy: boolean } | null
}): React.JSX.Element {
  const router = useRouter()
  if (sessions.length === 0) {
    return (
      <Empty title="No history yet" detail="Finished sessions appear here." testID="today-empty" />
    )
  }
  return (
    <Stack gap="group">
      <Text variant="heading">History</Text>
      {byWeek(sessions, new Date()).map((week) => (
        <Stack key={week.label} gap="tight">
          <Text variant="fieldLabel" tone="muted">
            {week.label}
          </Text>
          <List>
            {week.items.map((session) => (
              <SessionRow
                key={session.id}
                session={session}
                onPress={() => {
                  router.push(sessionHref(session.id))
                }}
              />
            ))}
          </List>
        </Stack>
      ))}
      {older === null ? null : (
        <Button
          title="Show older sessions"
          kind="secondary"
          busy={older.busy}
          onPress={older.load}
          testID="today-older"
        />
      )}
    </Stack>
  )
}

/**
 * History as read, a page at a time — your own (#25), or an athlete's read by their coach (#30):
 * older sessions asked for only when shown more.
 */
export function PagedHistory({
  history,
  sessionHref,
  testID,
}: {
  readonly history: UseInfiniteQueryResult<WorkoutSessionSummary[]>
  readonly sessionHref: (sessionId: string) => string
  readonly testID: string
}): React.JSX.Element {
  return (
    <Loaded query={history} testID={testID}>
      {(data) => (
        <History
          sessions={data}
          sessionHref={sessionHref}
          older={
            history.hasNextPage
              ? {
                  load: () => {
                    void history.fetchNextPage()
                  },
                  busy: history.isFetchingNextPage,
                }
              : null
          }
        />
      )}
    </Loaded>
  )
}
