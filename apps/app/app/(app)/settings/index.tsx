import { useState } from 'react'
import { type SignUp, type WeightUnit, equipmentCount } from '@cedo/contract'
import {
  Button,
  type ChoiceOption,
  Choice,
  FormError,
  ListRow,
  NavButton,
  NumberInput,
  Screen,
  Stack,
  Text,
} from '../../../src/ui/index.ts'
import { useGroups, useInstance, useSetSignUp } from '../../../src/api/queries.ts'
import { useEquipment } from '../../../src/api/equipment-queries.ts'
import { useAuth } from '../../../src/auth/auth-provider.tsx'
import { useGoBackOnPhone } from '../../../src/lib/use-go-back.ts'
import { useSubmit } from '../../../src/lib/use-submit.ts'
import { useWeightUnit } from '../../../src/lib/weight-unit.ts'
import { RestAlertSetting, ServerSetting } from '../../../src/lib/device-settings.tsx'

const UNIT_OPTIONS: readonly ChoiceOption<WeightUnit>[] = [
  { value: 'kg', label: 'Kilograms' },
  { value: 'lb', label: 'Pounds' },
]

const SIGN_UP_OPTIONS: readonly ChoiceOption<SignUp>[] = [
  { value: 'open', label: 'Open' },
  { value: 'closed', label: 'Closed' },
]

export default function Settings(): React.JSX.Element {
  const { me, signOut, updateAccount } = useAuth()
  const groups = useGroups()
  const equipment = useEquipment()
  const { submit, error } = useSubmit()
  const unit = useWeightUnit()
  // Reached from Today's header on a phone, so pushed: back to it. A tab of the sidebar elsewhere.
  const goBack = useGoBackOnPhone('/today')

  return (
    <Screen title="Settings" onBack={goBack} testID="settings-screen">
      <Stack gap="group">
        <Text tone="muted">{me === null ? '' : `Signed in as ${me.user.displayName}`}</Text>

        <Stack gap="label">
          <ListRow
            title="Weights"
            subtitle="How weights read and are typed"
            testID="settings-weights"
          />
          <Choice
            options={UNIT_OPTIONS}
            value={unit}
            onChange={(chosen) => {
              void submit(async () => {
                await updateAccount({ weightUnit: chosen })
              })
            }}
            testID="weight-unit"
          />
          <FormError message={error} testID="weight-unit-error" />
        </Stack>

        <RestAlertSetting />

        <BirthYear />

        <Stack gap="label">
          <ListRow
            title="Equipment"
            subtitle={equipment.data === undefined ? undefined : equipmentCount(equipment.data)}
            testID="settings-equipment"
          />
          <NavButton
            title="Your equipment"
            href="/settings/equipment"
            kind="secondary"
            testID="manage-equipment"
          />
        </Stack>

        <Stack gap="label">
          <ListRow
            title="Groups"
            // The groups read, not the sign-in's snapshot of them: creating or leaving one
            // refreshes this, and nothing refreshes that.
            subtitle={groups.data === undefined ? undefined : `${groups.data.length} you belong to`}
            testID="settings-groups"
          />
          <NavButton
            title="Manage groups"
            href="/settings/groups"
            kind="secondary"
            testID="manage-groups"
          />
        </Stack>

        <Stack gap="label">
          <ListRow
            title="Access tokens"
            subtitle="For MCP clients, so an AI can act as you"
            testID="settings-tokens"
          />
          <NavButton
            title="Connect your AI"
            href="/settings/connect"
            kind="secondary"
            testID="connect-ai"
          />
          <NavButton
            title="Manage tokens"
            href="/settings/tokens"
            kind="secondary"
            testID="manage-tokens"
          />
        </Stack>

        {me?.curator === true ? <SignUpSetting /> : null}

        <ServerSetting />

        <Button
          title="Sign out"
          kind="destructive"
          onPress={() => {
            void signOut()
          }}
          testID="sign-out"
        />
      </Stack>
    </Screen>
  )
}

/**
 * The curator's switch (#71): open sign-up while testers register, then close it. Shown only to the
 * curator, as `Me.curator` says; the server refuses anyone else.
 */
function SignUpSetting(): React.JSX.Element {
  const instance = useInstance()
  const setSignUp = useSetSignUp()
  const { submit, error } = useSubmit()
  return (
    <Stack gap="label">
      <ListRow
        title="Sign-up"
        subtitle="Whether anyone who reaches this instance can create an account"
        testID="settings-sign-up"
      />
      {instance.data === undefined ? null : (
        <Choice
          options={SIGN_UP_OPTIONS}
          value={instance.data.signUp}
          onChange={(chosen) => {
            void submit(async () => {
              await setSignUp.mutateAsync(chosen)
            })
          }}
          testID="sign-up"
        />
      )}
      <FormError message={error} testID="sign-up-error" />
    </Stack>
  )
}

/** The year they were born (#42), kept for whoever plans their training — empty to forget it. */
function BirthYear(): React.JSX.Element {
  const { me, updateAccount } = useAuth()
  const saved = me?.user.birthYear ?? null
  const [year, setYear] = useState(saved)
  const { submit, busy, error } = useSubmit()
  return (
    <Stack gap="label">
      <ListRow
        title="Year of birth"
        subtitle="So whoever plans your training knows your age"
        testID="settings-birth-year"
      />
      <Stack direction="row" gap="label" align="center">
        <Stack grow>
          <NumberInput value={year} onChange={setYear} placeholder="1990" testID="birth-year" />
        </Stack>
        <Button
          title="Save"
          kind="secondary"
          disabled={year === saved}
          busy={busy}
          onPress={() => {
            void submit(async () => {
              await updateAccount({ birthYear: year })
            })
          }}
          testID="birth-year-save"
        />
      </Stack>
      <FormError message={error} testID="birth-year-error" />
    </Stack>
  )
}
