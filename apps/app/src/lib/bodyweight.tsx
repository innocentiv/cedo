import { useState } from 'react'
import {
  type WeighIn,
  bodyweightTrend,
  calendarDayOf,
  trendParts,
  weighInParts,
} from '@cedo/contract'
import {
  Button,
  Card,
  DimensionInput,
  FormError,
  Icon,
  List,
  Loaded,
  Meta,
  RemoveButton,
  Row,
  Stack,
  Text,
} from '../ui/index.ts'
import { useBodyweight, useRemoveWeighIn, useWeighIn } from '../api/weigh-in-queries.ts'
import { useAuth } from '../auth/auth-provider.tsx'
import { useSubmit } from './use-submit.ts'
import { useWeightUnit } from './weight-unit.ts'

/** Past weigh-ins shown before "Show all": a week's, weighed daily. */
const SHOWN = 7

/**
 * Bodyweight (#42): the latest weigh-in and its change over the period, today's taken, and the
 * period's below — yours on Progress, or an athlete's on their page, taken by either. Every word
 * and number is the contract's (`weigh-in.ts`). See GLOSSARY.md, "Weigh-in".
 */
export function BodyweightCard({
  athleteId,
  weeks,
  testID,
}: {
  /** Whose: an athlete you coach — or, left out, you. */
  readonly athleteId?: string
  readonly weeks: number
  readonly testID: string
}): React.JSX.Element {
  const unit = useWeightUnit()
  return (
    <Card title="Bodyweight" testID={testID}>
      <Loaded query={useBodyweight(athleteId, weeks)} testID={`${testID}-read`}>
        {(bodyweight) => {
          const trend = bodyweightTrend(bodyweight)
          const parts = trend === null ? null : trendParts(trend, unit)
          return (
            <Stack gap="group">
              {parts === null ? (
                <Text tone="muted" testID={`${testID}-none`}>
                  No weigh-ins yet.
                </Text>
              ) : (
                <Stack direction="row" align="center" gap="label">
                  <Icon name="bodyweight" tone="muted" />
                  <Stack gap="tight">
                    <Text variant="display" testID={`${testID}-latest`}>
                      {parts.weight}
                    </Text>
                    <Meta
                      pieces={[
                        parts.on,
                        ...(parts.change === null
                          ? []
                          : [{ text: parts.change, testID: `${testID}-change` }]),
                      ]}
                    />
                  </Stack>
                </Stack>
              )}
              <Today athleteId={athleteId} testID={`${testID}-today`} />
              <Past
                weighIns={
                  bodyweight.before === null
                    ? bodyweight.weighIns
                    : [...bodyweight.weighIns, bodyweight.before]
                }
                athleteId={athleteId}
                testID={testID}
              />
            </Stack>
          )
        }}
      </Loaded>
    </Card>
  )
}

/** Today's weight, typed in the reader's unit; taken again today, it replaces the one before. */
function Today({
  athleteId,
  testID,
}: {
  readonly athleteId: string | undefined
  readonly testID: string
}): React.JSX.Element {
  const [weightG, setWeightG] = useState<number | null>(null)
  const unit = useWeightUnit()
  const take = useWeighIn(athleteId)
  const { submit, busy, error } = useSubmit()
  return (
    <Stack gap="label">
      <Stack direction="row" gap="label" align="flex-end">
        <Stack grow>
          <DimensionInput
            dimension="weight"
            value={weightG}
            onChange={setWeightG}
            label={`Today, ${unit}`}
            testID={`${testID}-weight`}
          />
        </Stack>
        <Button
          title="Save"
          kind="secondary"
          disabled={weightG === null}
          busy={busy}
          onPress={() => {
            if (weightG === null) return
            void submit(async () => {
              await take.mutateAsync({ day: calendarDayOf(new Date()), weightG })
              setWeightG(null)
            })
          }}
          testID={`${testID}-save`}
        />
      </Stack>
      <FormError message={error} testID={`${testID}-error`} />
    </Stack>
  )
}

/**
 * The period's weigh-ins, newest first, then the latest before it — the one its change is from,
 * which may be the latest of all, and is removed here too. A week's, until all are asked for.
 */
function Past({
  weighIns,
  athleteId,
  testID,
}: {
  readonly weighIns: readonly WeighIn[]
  readonly athleteId: string | undefined
  readonly testID: string
}): React.JSX.Element | null {
  const [all, setAll] = useState(false)
  if (weighIns.length === 0) return null
  const shown = all ? weighIns : weighIns.slice(0, SHOWN)
  return (
    <Stack gap="label" testID={`${testID}-list`}>
      <List>
        {shown.map((weighIn, at) => (
          <PastWeighIn
            key={weighIn.id}
            weighIn={weighIn}
            athleteId={athleteId}
            testID={`${testID}-weigh-in-${String(at)}`}
          />
        ))}
      </List>
      {shown.length < weighIns.length ? (
        <Button
          title={`Show all ${String(weighIns.length)}`}
          kind="secondary"
          size="compact"
          onPress={() => {
            setAll(true)
          }}
          testID={`${testID}-all`}
        />
      ) : null}
    </Stack>
  )
}

/**
 * One weigh-in: its day, who took it when that says something, its weight — and the minus, asked
 * twice, for who may remove it.
 */
function PastWeighIn({
  weighIn,
  athleteId,
  testID,
}: {
  readonly weighIn: WeighIn
  readonly athleteId: string | undefined
  readonly testID: string
}): React.JSX.Element {
  const unit = useWeightUnit()
  const readerId = useAuth().me?.user.id ?? ''
  const remove = useRemoveWeighIn(athleteId)
  const { submit, busy, error } = useSubmit()
  const { day, weight, by } = weighInParts(weighIn, unit, {
    readerId,
    athleteId: athleteId ?? readerId,
  })
  return (
    <Stack gap="tight" testID={testID}>
      <Row
        title={day}
        meta={by === null ? undefined : [by]}
        trail={
          <Stack direction="row" align="center" gap="label">
            <Text variant="mark">{weight}</Text>
            {weighIn.canDelete ? (
              <RemoveButton
                label={`Remove ${day}`}
                onRemove={() => {
                  // Once: a second Remove while the first is on its way would ask to remove it twice.
                  if (busy) return
                  void submit(async () => {
                    await remove.mutateAsync(weighIn.id)
                  })
                }}
                testID={`${testID}-remove`}
              />
            ) : null}
          </Stack>
        }
      />
      <FormError message={error} testID={`${testID}-remove-error`} />
    </Stack>
  )
}
