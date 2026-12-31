import { useRouter } from 'expo-router'
import { equipmentCount } from '@cedo/contract'
import { Button, Card, Icon, List, Row, Screen, Stack, Text } from '../../../src/ui/index.ts'
import { useGroups } from '../../../src/api/queries.ts'
import { useEquipment } from '../../../src/api/equipment-queries.ts'
import { useAuth } from '../../../src/auth/auth-provider.tsx'
import { useGoBackOnPhone } from '../../../src/lib/use-go-back.ts'
import { BirthYear, SignUpSetting, WeightUnitSetting } from '../../../src/lib/account-settings.tsx'
import {
  RestAlertSetting,
  ServerSetting,
  offersRestAlert,
} from '../../../src/lib/device-settings.tsx'

/**
 * Settings, in cards by what they are about: you, what you train with and who with, your AI, your
 * data, and the server. A setting is set where it reads; one with a screen of its own opens it.
 */
export default function Settings(): React.JSX.Element {
  const { me, signOut, server } = useAuth()
  // Reached from Today's header on a phone, so pushed: back to it. A tab of the sidebar elsewhere.
  const goBack = useGoBackOnPhone('/today')
  // The web app is its server's own, so says nothing of it; only the curator opens sign-up. A
  // setting that is not offered is left out of its card, never drawn as nothing between two rules.
  const aboutServer = server.base !== null || me?.curator === true

  return (
    <Screen title="Settings" onBack={goBack} testID="settings-screen">
      <Stack gap="group">
        {me === null ? null : (
          <Text tone="muted">
            Signed in as <Text variant="rowTitle">{me.user.displayName}</Text>
          </Text>
        )}
        <Card list>
          <List>
            <WeightUnitSetting />
            {offersRestAlert ? <RestAlertSetting /> : null}
            <BirthYear />
          </List>
        </Card>
        <Places />
        <Card list>
          <List>
            <Opens
              icon="connect-ai"
              title="Connect your AI"
              meta="Over MCP, with a token of yours"
              href="/settings/connect"
              testID="connect-ai"
            />
            <Opens
              icon="tokens"
              title="Access tokens"
              meta="For MCP clients, so an AI can act as you"
              href="/settings/tokens"
              testID="manage-tokens"
            />
          </List>
        </Card>
        <Card list>
          <List>
            <Opens
              icon="export"
              title="Your data"
              meta="Spreadsheets, and backups to import"
              href="/settings/data"
              testID="your-data"
            />
          </List>
        </Card>
        {aboutServer ? (
          <Card list>
            <List>
              {server.base === null ? null : <ServerSetting base={server.base} />}
              {me?.curator === true ? <SignUpSetting /> : null}
            </List>
          </Card>
        ) : null}
        <Button
          title="Sign out"
          kind="destructive"
          icon="sign-out"
          onPress={() => {
            void signOut()
          }}
          testID="sign-out"
        />
      </Stack>
    </Screen>
  )
}

/** A row that opens a screen of settings, its glyph before it and what it holds at its end. */
function Opens({
  icon,
  title,
  meta,
  value,
  href,
  testID,
}: {
  readonly icon: React.ComponentProps<typeof Icon>['name']
  readonly title: string
  readonly meta?: string
  readonly value?: React.ReactNode
  readonly href:
    | '/settings/equipment'
    | '/settings/groups'
    | '/settings/connect'
    | '/settings/tokens'
    | '/settings/data'
  readonly testID: string
}): React.JSX.Element {
  const router = useRouter()
  return (
    <Row
      lead={<Icon name={icon} size="inline" />}
      title={title}
      meta={meta === undefined ? undefined : [meta]}
      trail={value}
      opens
      onPress={() => {
        router.push(href)
      }}
      testID={testID}
    />
  )
}

/** What you train with, and who with: each a screen of its own, what it holds said beside it. */
function Places(): React.JSX.Element {
  const groups = useGroups()
  const equipment = useEquipment()
  return (
    <Card list>
      <List>
        <Opens
          icon="equipment"
          title="Equipment"
          value={
            equipment.data === undefined ? null : (
              <Text tone="muted" testID="settings-equipment">
                {equipmentCount(equipment.data)}
              </Text>
            )
          }
          href="/settings/equipment"
          testID="manage-equipment"
        />
        <Opens
          icon="groups"
          title="Groups"
          // The groups read, not the sign-in's snapshot of them: creating or leaving one
          // refreshes this, and nothing refreshes that.
          value={
            groups.data === undefined ? null : (
              <Text tone="muted" testID="settings-groups">
                {`${groups.data.length} you belong to`}
              </Text>
            )
          }
          href="/settings/groups"
          testID="manage-groups"
        />
      </List>
    </Card>
  )
}
