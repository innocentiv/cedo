import { useState } from 'react'
import {
  Button,
  Field,
  FormError,
  FrontDoor,
  Input,
  NavButton,
  Stack,
  Text,
} from '../../src/ui/index.ts'
import { useInstance } from '../../src/api/queries.ts'
import { useAuth } from '../../src/auth/auth-provider.tsx'
import { useSubmit } from '../../src/lib/use-submit.ts'

export default function Register(): React.JSX.Element {
  const { register } = useAuth()
  const instance = useInstance()
  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [password, setPassword] = useState('')
  const { submit, busy, error, fieldError } = useSubmit()

  const onSubmit = () => {
    void submit(async () => {
      await register({ username, password, displayName })
    })
  }

  return (
    <FrontDoor testID="register-screen">
      <Stack gap="group">
        <Text variant="titleCompact" accessibilityRole="header">
          Create an account
        </Text>
        {/* Reached by its address while sign-up is closed (#71): the server would refuse it. */}
        {instance.data?.signUp === 'closed' ? (
          <Text tone="muted" testID="register-closed-notice">
            This instance is not taking new accounts: ask its curator.
          </Text>
        ) : null}
        <Field
          label="Username"
          error={fieldError('username')}
          hint="Letters, numbers, dot, underscore, hyphen."
        >
          <Input
            value={username}
            onChangeText={setUsername}
            autoComplete="username"
            autoFocus
            testID="register-username"
          />
        </Field>
        <Field label="Display name" error={fieldError('displayName')}>
          <Input
            value={displayName}
            onChangeText={setDisplayName}
            autoCapitalize="sentences"
            autoComplete="name"
            testID="register-display-name"
          />
        </Field>
        <Field label="Password" error={fieldError('password')} hint="At least 8 characters.">
          <Input
            value={password}
            onChangeText={setPassword}
            secure
            autoComplete="new-password"
            onSubmitEditing={onSubmit}
            testID="register-password"
          />
        </Field>
        <FormError message={error} testID="register-error" />
        <Button title="Create account" onPress={onSubmit} busy={busy} testID="register-submit" />
        <NavButton title="I already have one" href="/login" kind="secondary" testID="to-login" />
      </Stack>
    </FrontDoor>
  )
}
