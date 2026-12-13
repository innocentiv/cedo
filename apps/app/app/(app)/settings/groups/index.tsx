import { useState } from 'react'
import { useRouter } from 'expo-router'
import { GROUP_ROLE_LABELS, type GroupMembership } from '@cedo/contract'
import {
  Avatar,
  Button,
  Card,
  Empty,
  Field,
  FormError,
  Input,
  List,
  Loaded,
  Row,
  Screen,
  Stack,
  Text,
} from '../../../../src/ui/index.ts'
import { useCreateGroup, useGroups } from '../../../../src/api/queries.ts'
import { useSubmit } from '../../../../src/lib/use-submit.ts'
import { useGoBack } from '../../../../src/lib/use-go-back.ts'

export default function Groups(): React.JSX.Element {
  const goBack = useGoBack('/settings')
  const groups = useGroups()
  const create = useCreateGroup()
  const { submit, busy, error } = useSubmit()
  const [name, setName] = useState('')

  const add = () => {
    void submit(async () => {
      await create.mutateAsync({ name })
      setName('')
    })
  }

  return (
    <Screen onBack={goBack} title="Groups" testID="groups-screen">
      <Text tone="muted">
        Everything you own belongs to a group. Your personal one is private; shared groups let other
        people read or edit what is in them.
      </Text>

      <Loaded query={groups} testID="groups">
        {(data) =>
          data.length === 0 ? (
            <Empty title="No groups" testID="groups-empty" />
          ) : (
            <Card list>
              <List testID="group-list">
                {data.map((group) => (
                  <GroupRow key={group.id} group={group} />
                ))}
              </List>
            </Card>
          )
        }
      </Loaded>

      <Field label="New group">
        <Stack direction="row" gap="label" align="center">
          <Stack grow>
            <Input value={name} onChangeText={setName} placeholder="Squad" testID="group-name" />
          </Stack>
          <Button title="Create" icon="add" onPress={add} busy={busy} testID="create-group" />
        </Stack>
      </Field>

      <FormError message={error} testID="groups-error" />
    </Screen>
  )
}

/** A group of yours: its initial, its name, whether it is shared and with how many, your role. */
function GroupRow({ group }: { readonly group: GroupMembership }): React.JSX.Element {
  const router = useRouter()
  return (
    <Row
      lead={<Avatar name={group.name} />}
      title={group.name}
      nameTestID={`group-name-${group.id}`}
      meta={
        group.kind === 'personal'
          ? ['Personal']
          : ['Shared', `${group.memberCount} ${group.memberCount === 1 ? 'member' : 'members'}`]
      }
      trail={<Text tone="muted">{GROUP_ROLE_LABELS[group.role]}</Text>}
      opens
      onPress={() => {
        router.push(`/settings/groups/${group.id}`)
      }}
      testID={`group-row-${group.id}`}
    />
  )
}
