import { useState } from 'react'
import type { SignUp, WeightUnit } from '@cedo/contract'
import {
  Button,
  type ChoiceOption,
  Choice,
  FormError,
  NumberInput,
  Setting,
  Stack,
} from '../ui/index.ts'
import { useInstance, useSetSignUp } from '../api/queries.ts'
import { useAuth } from '../auth/auth-provider.tsx'
import { useSubmit } from './use-submit.ts'
import { useWeightUnit } from './weight-unit.ts'

/**
 * The settings the account keeps, set where they read on Settings: the weight unit, the year of
 * birth, and — the curator's only — whether the server takes new accounts.
 */

const UNIT_OPTIONS: readonly ChoiceOption<WeightUnit>[] = [
  { value: 'kg', label: 'Kilograms' },
  { value: 'lb', label: 'Pounds' },
]

const SIGN_UP_OPTIONS: readonly ChoiceOption<SignUp>[] = [
  { value: 'open', label: 'Open' },
  { value: 'closed', label: 'Closed' },
]

export function WeightUnitSetting(): React.JSX.Element {
  const { updateAccount } = useAuth()
  const unit = useWeightUnit()
  const { submit, error } = useSubmit()
  return (
    <Setting
      icon="weight-unit"
      title="Weights"
      meta={['How weights read and are typed']}
      testID="settings-weights"
    >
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
    </Setting>
  )
}

/**
 * The curator's switch (#71): open sign-up while testers register, then close it. Shown only to the
 * curator, as `Me.curator` says; the server refuses anyone else.
 */
export function SignUpSetting(): React.JSX.Element {
  const instance = useInstance()
  const setSignUp = useSetSignUp()
  const { submit, error } = useSubmit()
  return (
    <Setting
      title="Sign-up"
      meta={['Whether anyone who reaches your server can create an account']}
      testID="settings-sign-up"
    >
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
    </Setting>
  )
}

/** The year they were born (#42), kept for whoever plans their training — empty to forget it. */
export function BirthYear(): React.JSX.Element {
  const { me, updateAccount } = useAuth()
  const saved = me?.user.birthYear ?? null
  const [year, setYear] = useState(saved)
  const { submit, busy, error } = useSubmit()
  return (
    <Setting
      icon="year-of-birth"
      title="Year of birth"
      meta={['So whoever plans your training knows your age']}
      testID="settings-birth-year"
    >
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
    </Setting>
  )
}
