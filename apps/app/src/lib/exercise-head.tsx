import { useState } from 'react'
import { AREA_LABELS, type Exercise, TRACKING_LABELS, areaOfExercise } from '@cedo/contract'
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
import { type Pinning, TransferChoice, groupCalled, pinnedPiece, usePlace } from './placement.tsx'
import { useSubmit } from './use-submit.ts'

/**
 * What an exercise is, at the top of its page: its area's tile, large, beside its area, how it is
 * measured, and a line for each of `pieces` — the group it is in and pinned, or whose history it is.
 */
export function ExerciseIdentity({
  exercise,
  pieces,
}: {
  readonly exercise: Exercise
  readonly pieces: readonly MetaPiece[]
}): React.JSX.Element {
  const area = areaOfExercise(exercise)
  return (
    <Stack direction="row" align="center" gap="group">
      <AreaTile area={area} size="page" />
      <Stack grow gap="tight">
        {area === null ? null : <Text variant="rowTitle">{AREA_LABELS[area]}</Text>}
        <Meta pieces={[TRACKING_LABELS[exercise.tracking]]} />
        {pieces.map((piece, at) => (
          <Meta key={String(at)} pieces={[piece]} />
        ))}
      </Stack>
    </Stack>
  )
}

/**
 * An exercise's head, as its page opens (#29): its area's tile, large, beside what it is — its
 * area, how it is measured, the group it is in, and pinned — then what can be done with it: Edit
 * for who edits it (`action`; a reader's Duplicate is the page's, under the head), its pin, and
 * for who edits it Transfer, the groups it may go to shown under the buttons, each asked twice.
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
  /** Before the pin: Edit for who edits it; nothing for a reader. */
  readonly action: React.ReactNode
}): React.JSX.Element {
  const { groups, owner, targets } = usePlace(exercise.ownerGroupId, exercise.canEdit)
  const { submit, busy, error } = useSubmit()
  const [choosing, setChoosing] = useState(false)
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
    ...pinnedPiece(exercise.isFavourite),
  ]
  return (
    <Stack gap="group">
      <ExerciseIdentity exercise={exercise} pieces={place} />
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
