import type { Workout } from '@cedo/contract'
import { useFavouriteWorkout, useTransferWorkout } from '../api/queries.ts'
import { ErrorNotice, FormError, Icon, Meta, Row, Sheet, Stack, Text, Well } from '../ui/index.ts'
import { TransferChoice, groupCalled, usePinning, usePlace } from './ownership-line.tsx'
import { useSubmit } from './use-submit.ts'

/**
 * Under a plan's name (#26): which group it is in, and that it is pinned. What changes either is in
 * its menu (`PlanMenu`), being rarely done.
 */
export function WorkoutPlace({ workout }: { readonly workout: Workout }): React.JSX.Element {
  const { owner, groups } = usePlace(workout.ownerGroupId)
  return (
    <Meta
      pieces={[
        // Unread, it says so where it would be; the menu offers to read them again.
        ...(groups.error === null
          ? []
          : [{ text: 'Your groups could not be read', tone: 'danger' as const }]),
        ...(owner === undefined
          ? []
          : [
              {
                text: `In ${groupCalled(owner)}`,
                icon: 'groups' as const,
                testID: 'workout-transfer-owner',
              },
            ]),
        ...(workout.isFavourite ? [{ text: 'Pinned', icon: 'pin' as const }] : []),
      ]}
    />
  )
}

/**
 * A plan's menu, from the ⋯ beside its name: pinning it, and — for who edits it — transferring it to
 * another group, each group asked twice. Every transfer has a shared group on one side, and others
 * feel it at once; the server refuses a group that cannot read every exercise the plan uses, and
 * says which, here.
 */
export function PlanMenu({
  workout,
  open,
  onClose,
}: {
  readonly workout: Workout
  readonly open: boolean
  readonly onClose: () => void
}): React.JSX.Element {
  const transfer = useTransferWorkout()
  const pin = usePinning(useFavouriteWorkout(), workout, 'workout-pin')
  const { groups, targets } = usePlace(workout.ownerGroupId, workout.canEdit)
  const { submit, busy, error } = useSubmit()
  return (
    <Sheet open={open} onClose={onClose} title={workout.name} testID="workout-menu">
      <Stack gap="tight">
        <Row
          lead={<Icon name={pin.pinned ? 'unpin' : 'pin'} />}
          title={pin.pinned ? 'Unpin' : 'Pin'}
          // Busy, not pressed twice: the old pin's button said so the same way.
          onPress={pin.busy ? undefined : pin.onToggle}
          testID={pin.testID}
        />
        <FormError message={pin.error} testID={`${pin.testID}-error`} />
      </Stack>
      {groups.error === null ? null : (
        <ErrorNotice
          message={groups.error.message}
          onRetry={() => {
            void groups.refetch()
          }}
          testID="workout-transfer-groups-error"
        />
      )}
      {targets.length === 0 ? null : (
        <Well>
          <Stack gap="group">
            <Stack gap="tight">
              <Stack direction="row" align="center" gap="label">
                <Icon name="transfer" />
                <Text variant="rowTitle">Transfer to a group</Text>
              </Stack>
              <Text variant="caption" tone="muted">
                Everyone in the group sees it at once. A plan goes only where every exercise it uses
                can be read.
              </Text>
            </Stack>
            <TransferChoice
              targets={targets}
              busy={busy}
              onTransfer={async (groupId) => {
                await submit(async () => {
                  await transfer.mutateAsync({ id: workout.id, toGroupId: groupId })
                  onClose()
                })
              }}
              onKeep={onClose}
              testID="workout-transfer"
            />
            <FormError message={error} testID="workout-transfer-error" />
          </Stack>
        </Well>
      )}
    </Sheet>
  )
}
