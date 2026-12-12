import { useState } from 'react'
import { type GroupMembership, sayGroup } from '@cedo/contract'
import {
  Button,
  ConfirmButton,
  ErrorNotice,
  FormError,
  IconButton,
  PinButton,
  Stack,
  Text,
} from '../ui/index.ts'
import { useGroups } from '../api/queries.ts'
import { useSubmit } from './use-submit.ts'

/** A group as a sentence names it: `your personal group`, `the starter library`, or its name. */
export const groupCalled = (group: GroupMembership): string =>
  sayGroup(group, { personal: 'your personal group', library: 'the starter library' })

/** Pinning it, as the line under its name offers it: whether it is, and a tap to change that. */
export interface Pinning {
  readonly pinned: boolean
  readonly onToggle: () => void
  readonly busy: boolean
  /** Why the last tap was refused. */
  readonly error: string | null
  readonly testID: string
}

/**
 * Pinning an exercise or a plan, by the favourite mutation of its kind — one submission of its own,
 * so a refused pin shows on the line, and only the star is busy.
 */
export function usePinning(
  favourite: { readonly mutateAsync: (on: { id: string; on: boolean }) => Promise<unknown> },
  of: { readonly id: string; readonly isFavourite: boolean },
  testID: string,
): Pinning {
  const { submit, busy, error } = useSubmit()
  return {
    pinned: of.isFavourite,
    busy,
    error,
    onToggle: () => {
      void submit(async () => {
        await favourite.mutateAsync({ id: of.id, on: !of.isFavourite })
      })
    },
    testID,
  }
}

/**
 * One line under an exercise's or a plan's name: which group it is in, then — small, as glyphs, being
 * rarely used — a star pinning it, and a transfer to another group the server says you may transfer
 * into (`canTransferInto`), when you edit it. The star is there at once; where it is, and where it
 * may go, once your groups are read. The transfer opens its choice under the line, asked twice: it
 * can be transferred back, but every transfer has a shared group on one side — your personal group
 * is your only one — and others feel it at once. Out of the starter library it leaves every account;
 * out of a group, the members' plans lose it; into one, everyone in it sees it. A refusal is the
 * server's, shown as it is: a plan goes only where every exercise it uses can be read, and says
 * which cannot.
 */
export function OwnershipLine({
  ownerGroupId,
  canEdit,
  transfer,
  pin,
  testID,
}: {
  readonly ownerGroupId: string
  readonly canEdit: boolean
  readonly transfer: (toGroupId: string) => Promise<unknown>
  readonly pin: Pinning
  readonly testID: string
}): React.JSX.Element {
  const { groups, owner, targets } = usePlace(ownerGroupId, canEdit)
  const { submit, busy, error } = useSubmit()
  const [choosing, setChoosing] = useState(false)
  const movable = targets.length > 0
  return (
    <Stack gap="tight">
      <Stack direction="row" align="center" gap="label">
        <Stack grow>
          {owner === undefined ? null : (
            <Text variant="caption" tone="muted" numberOfLines={1} testID={`${testID}-owner`}>
              {`In ${groupCalled(owner)}`}
            </Text>
          )}
        </Stack>
        <PinButton
          pinned={pin.pinned}
          busy={pin.busy}
          onToggle={pin.onToggle}
          // The last glyph lines up with the content's edge.
          testID={pin.testID}
        />
        {movable ? (
          <IconButton
            name="transfer"
            label="Transfer to group"
            size="small"
            tone={choosing ? 'default' : 'muted'}
            onPress={() => {
              setChoosing(!choosing)
            }}
            testID={testID}
          />
        ) : null}
      </Stack>
      {groups.error === null ? null : (
        <ErrorNotice
          message={groups.error.message}
          onRetry={() => {
            void groups.refetch()
          }}
          testID={`${testID}-groups-error`}
        />
      )}
      <FormError message={pin.error} testID={`${pin.testID}-error`} />
      {movable && choosing ? (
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
          testID={testID}
        />
      ) : null}
      <FormError message={error} testID={`${testID}-error`} />
    </Stack>
  )
}

/**
 * Where it is, and where its editor may transfer it — into a group the server says they may
 * (`canTransferInto`) — once their groups are read.
 */
export function usePlace(ownerGroupId: string, canEdit = false) {
  const groups = useGroups()
  const mine = groups.data ?? []
  return {
    groups,
    owner: mine.find((g) => g.id === ownerGroupId),
    targets: canEdit ? mine.filter((g) => g.canTransferInto && g.id !== ownerGroupId) : [],
  }
}

/**
 * The groups it may be transferred into, each asked twice — and a way to keep it where it is. Not
 * "Cancel": an armed transfer beside it has its own.
 */
export function TransferChoice({
  targets,
  busy,
  onTransfer,
  onKeep,
  testID,
}: {
  readonly targets: readonly GroupMembership[]
  readonly busy: boolean
  readonly onTransfer: (groupId: string) => Promise<void>
  readonly onKeep: () => void
  readonly testID: string
}): React.JSX.Element {
  return (
    <Stack gap="tight" testID={`${testID}-targets`}>
      {targets.map((group) => (
        <ConfirmButton
          key={group.id}
          title={`Transfer to ${groupCalled(group)}`}
          kind="secondary"
          busy={busy}
          onConfirm={async () => {
            await onTransfer(group.id)
          }}
          testID={`${testID}-to-${group.id}`}
        />
      ))}
      <Button
        title="Keep it where it is"
        kind="ghost"
        disabled={busy}
        onPress={onKeep}
        testID={`${testID}-cancel`}
      />
    </Stack>
  )
}
