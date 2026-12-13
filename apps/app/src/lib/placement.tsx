import { type GroupMembership, sayGroup } from '@cedo/contract'
import { Button, ConfirmButton, type MetaPiece, Stack } from '../ui/index.ts'
import { useGroups } from '../api/queries.ts'
import { useSubmit } from './use-submit.ts'

/** A group as a sentence names it: `your personal group`, `the starter library`, or its name. */
export const groupCalled = (group: GroupMembership): string =>
  sayGroup(group, { personal: 'your personal group', library: 'the starter library' })

/** Pinned, as a line about an exercise or a plan says it — or nothing, when it is not. */
export const pinnedPiece = (pinned: boolean): MetaPiece[] =>
  pinned ? [{ text: 'Pinned', icon: 'pin' }] : []

/** Pinning it, as its page or its menu offers it: whether it is, and a tap to change that. */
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
 * so a refused pin shows where it was asked, and only Pin is busy.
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
