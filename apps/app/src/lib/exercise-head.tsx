import { useState } from 'react'
import { AREA_LABELS, type Exercise, areaOfExercise } from '@cedo/contract'
import {
  AreaTile,
  Button,
  ErrorNotice,
  FormError,
  Meta,
  type MetaPiece,
  Stack,
  Text,
} from '../ui/index.ts'
import { TRACKING_LABELS } from './exercise-form.tsx'
import { type Pinning, TransferChoice, groupCalled, usePlace } from './ownership-line.tsx'
import { useSubmit } from './use-submit.ts'

/**
 * An exercise's head, as its page opens (#29): its area's tile, large, beside what it is — its
 * area, how it is measured, the group it is in, and pinned — then what can be done with it: its
 * first action (Edit, or a reader's own), its pin, and for who edits it Transfer, the groups it may
 * go to shown under the buttons, each asked twice.
 */
export function ExerciseHead({
  exercise,
  pin,
  transfer,
  action,
}: {
  readonly exercise: Exercise
  readonly pin: Pinning
  readonly transfer: (toGroupId: string) => Promise<unknown>
  /** Before the pin: Edit for who edits it. */
  readonly action: React.ReactNode
}): React.JSX.Element {
  const { groups, owner, targets } = usePlace(exercise.ownerGroupId, exercise.canEdit)
  const { submit, busy, error } = useSubmit()
  const [choosing, setChoosing] = useState(false)
  const area = areaOfExercise(exercise)
  const place: MetaPiece[] = [
    ...(owner === undefined
      ? []
      : [
          {
            text: `In ${groupCalled(owner)}`,
            icon: 'groups' as const,
            testID: 'exercise-transfer-owner',
          },
        ]),
    ...(exercise.isFavourite ? [{ text: 'Pinned', icon: 'pin' as const }] : []),
  ]
  return (
    <Stack gap="group">
      <Stack direction="row" align="center" gap="group">
        <AreaTile area={area} size="page" />
        <Stack grow gap="tight">
          {area === null ? null : <Text variant="rowTitle">{AREA_LABELS[area]}</Text>}
          <Meta pieces={[TRACKING_LABELS[exercise.tracking]]} />
          {place.map((piece, at) => (
            <Meta key={String(at)} pieces={[piece]} />
          ))}
        </Stack>
      </Stack>
      {groups.error === null ? null : (
        <ErrorNotice
          message={groups.error.message}
          onRetry={() => {
            void groups.refetch()
          }}
          testID="exercise-transfer-groups-error"
        />
      )}
      <Stack direction="row" gap="label" wrap>
        {action}
        <Button
          title={pin.pinned ? 'Unpin' : 'Pin'}
          kind="secondary"
          icon={pin.pinned ? 'unpin' : 'pin'}
          busy={pin.busy}
          onPress={pin.onToggle}
          testID={pin.testID}
        />
        {targets.length === 0 ? null : (
          <Button
            title="Transfer"
            kind="secondary"
            icon="transfer"
            onPress={() => {
              setChoosing(!choosing)
            }}
            testID="exercise-transfer"
          />
        )}
      </Stack>
      <FormError message={pin.error} testID={`${pin.testID}-error`} />
      {targets.length > 0 && choosing ? (
        <TransferChoice
          targets={targets}
          busy={busy}
          onTransfer={async (groupId) => {
            await submit(async () => {
              await transfer(groupId)
            })
            setChoosing(false)
          }}
          onKeep={() => {
            setChoosing(false)
          }}
          testID="exercise-transfer"
        />
      ) : null}
      <FormError message={error} testID="exercise-transfer-error" />
    </Stack>
  )
}
