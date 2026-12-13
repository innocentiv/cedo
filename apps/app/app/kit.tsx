import { AREAS, AREA_LABELS, areaMix, bodyLoads, muscleSets } from '@cedo/contract'
import {
  AreaLegend,
  AreaMix,
  AreaTile,
  Avatar,
  BodyMap,
  Button,
  Card,
  Chip,
  Choice,
  ConfirmButton,
  Dock,
  DockTab,
  Field,
  ICON_NAMES,
  Icon,
  IconButton,
  Input,
  List,
  Meta,
  PushedHeader,
  Row,
  Screen,
  Section as KitSection,
  SideTab,
  Stack,
  StartButton,
  Text,
  TopHeader,
} from '../src/ui/index.ts'
import { KitPlanParts } from '../src/ui/kit-plan.tsx'
import { KitProgressParts } from '../src/ui/kit-progress.tsx'
import { KitSettingsParts } from '../src/ui/kit-settings.tsx'

/**
 * `/kit`: the design kit drawn by the app's own parts (docs/design/mocks/design-kit.html), in every
 * size it is used at. Linked from nowhere and holding no data, it is where a part is seen changing
 * before any screen uses it: a route test renders it, and `bun run shot /kit --anonymous`
 * photographs it (ADR-0017).
 */

/** An invented lower day — squats, Romanian deadlifts and planks — read by the contract's rules. */
const DAY = muscleSets([
  {
    sets: 4,
    muscles: [
      { muscle: 'quadriceps', loadPct: 60 },
      { muscle: 'gluteus_maximus', loadPct: 25 },
      { muscle: 'adductors', loadPct: 15 },
    ],
  },
  {
    sets: 3,
    muscles: [
      { muscle: 'hamstrings', loadPct: 60 },
      { muscle: 'gluteus_maximus', loadPct: 30 },
      { muscle: 'erector_spinae', loadPct: 10 },
    ],
  },
  {
    sets: 3,
    muscles: [
      { muscle: 'rectus_abdominis', loadPct: 70 },
      { muscle: 'obliques', loadPct: 30 },
    ],
  },
])

const MIX = areaMix(DAY)
const LOADS = bodyLoads(DAY)

export default function Kit(): React.JSX.Element {
  return (
    <Screen title="The design kit" testID="kit-screen">
      <Stack gap="section">
        <Section title="Body areas">
          {AREAS.map((area) => (
            <Stack key={area} direction="row" align="flex-end" gap="label">
              <AreaTile area={area} size="page" testID={`kit-tile-${area}`} />
              <AreaTile area={area} size="card" />
              <AreaTile area={area} size="row" />
              <AreaTile area={area} size="chip" />
              <Text variant="label">{AREA_LABELS[area]}</Text>
            </Stack>
          ))}
        </Section>
        <Section title="A mix of areas">
          <AreaMix mix={MIX} testID="kit-mix" />
          <AreaLegend mix={MIX} />
        </Section>
        <Section title="Body map">
          <Stack direction="row" align="flex-end" gap="group" wrap>
            <BodyMap loads={LOADS} size="hero" testID="kit-body" />
            <BodyMap loads={LOADS} size="card" />
            <BodyMap loads={LOADS} size="row" />
            <BodyMap loads={{}} size="card" label="Nothing worked" />
          </Stack>
        </Section>
        <Section title="Buttons">
          <Controls />
        </Section>
        <KitSection title="Navigation" line="Headers, the dock on a phone, the sidebar's tabs">
          <Navigation />
        </KitSection>
        <KitSection title="Rows" line="One row, every list: a lead, a title, its meta, a trail">
          <Rows />
        </KitSection>
        <KitSection
          title="Plans"
          line="A plan listed, refused, none yet; adding to a day; a set's numbers"
        >
          <KitPlanParts mix={MIX} loads={LOADS} onPress={NOTHING} />
        </KitSection>
        <KitSection title="Progress" line="A headed card, groups in a list, a muscle's load">
          <KitProgressParts onPress={NOTHING} />
        </KitSection>
        <KitSection
          title="Settings"
          line="A card of settings, each set where it reads; weights in columns"
        >
          <KitSettingsParts onPress={NOTHING} />
        </KitSection>
        <Section title="Icons">
          <Stack direction="row" gap="group" wrap>
            {ICON_NAMES.map((name) => (
              <Stack key={name} align="center" gap="tight">
                <Icon name={name} />
                <Text variant="caption" tone="muted">
                  {name}
                </Text>
              </Stack>
            ))}
          </Stack>
        </Section>
      </Stack>
    </Screen>
  )
}

/** Does nothing: the kit draws its parts, it does not act. */
const NOTHING = (): void => undefined

const RESERVE = ['0', '1', '2', '3', '4', '5'].map((value) => ({ value, label: value }))

/** The two headers, the dock with its start button, and the sidebar's tabs and its Resume. */
function Navigation(): React.JSX.Element {
  return (
    <Stack gap="section">
      <TopHeader
        title="Saturday 12 December"
        action={<IconButton name="settings" label="Settings" onPress={NOTHING} />}
      />
      <PushedHeader
        title="Upper / Lower — Block 2"
        onBack={NOTHING}
        backTestID="kit-back"
        action={<IconButton name="more" label="More for this workout" onPress={NOTHING} />}
      />
      <Dock
        shown
        start={
          <StartButton label="Start Lower A" shape="dock" onPress={NOTHING} testID="kit-start" />
        }
      >
        <DockTab label="Today" icon="tab-today" isFocused testID="kit-dock-today" />
        <DockTab label="Workouts" icon="tab-workouts" testID="kit-dock-workouts" />
        <DockTab label="Exercises" icon="tab-exercises" testID="kit-dock-exercises" />
        <DockTab label="Progress" icon="tab-progress" testID="kit-dock-progress" />
        <DockTab label="Athletes" icon="athletes" testID="kit-dock-athletes" />
      </Dock>
      <Stack gap="label">
        <StartButton
          label="Resume Lower A"
          clock={
            <Text variant="clock" tone="onAccent">
              24:12
            </Text>
          }
          shape="wide"
          onPress={NOTHING}
          testID="kit-resume"
        />
        <SideTab label="Today" icon="tab-today" isFocused testID="kit-side-today" />
        <SideTab label="Workouts" icon="tab-workouts" testID="kit-side-workouts" />
      </Stack>
    </Stack>
  )
}

/** The one row in each of its uses, in a card that holds a list, and a line of meta alone. */
function Rows(): React.JSX.Element {
  return (
    <Stack gap="group">
      <Card list>
        <List testID="kit-list">
          <Row
            lead={<AreaTile area="legs" />}
            title="Barbell Back Squat"
            meta={['5 sets', '5 × 100 kg']}
            trail={<BodyMap loads={LOADS} size="row" />}
            opens
            onPress={NOTHING}
            testID="kit-row"
          />
          <Row
            title="Lower A"
            meta={[
              'Sat 12 Dec',
              '1 h 10 min',
              '18 sets',
              { text: '3 personal bests', icon: 'personal-best', tone: 'best' },
            ]}
            opens
            onPress={NOTHING}
          />
          <Row
            lead={<Avatar name="Sam Rivera" />}
            title="Sam Rivera"
            meta={['@sam', { text: 'Northside Barbell Club', icon: 'groups' }]}
            opens
            onPress={NOTHING}
          />
          <Row title="Chosen" chosen onPress={NOTHING} />
          <Row title="Open beside its list" current onPress={NOTHING} />
        </List>
      </Card>
      <Meta
        pieces={[
          { text: 'Your personal group', icon: 'groups' },
          { text: 'Pinned', icon: 'pin' },
        ]}
      />
    </Stack>
  )
}

/** Every control of the kit, in each look it has: what a screen is made of. */
function Controls(): React.JSX.Element {
  return (
    <Stack gap="section">
      <Stack gap="group">
        <Button title="Log set" onPress={NOTHING} testID="kit-primary" />
        <Button title="Add exercise" kind="secondary" icon="add" onPress={NOTHING} />
        <Button title="Delete workout" kind="destructive" onPress={NOTHING} />
        <Button title="Skip" kind="ghost" onPress={NOTHING} />
        <Stack direction="row" gap="label" wrap>
          <Button title="+30 s" kind="secondary" size="compact" onPress={NOTHING} />
          <Button title="Remove" kind="destructive" size="compact" onPress={NOTHING} />
          <Button title="Saving" busy onPress={NOTHING} />
          <Button title="Disabled" kind="secondary" disabled onPress={NOTHING} />
        </Stack>
      </Stack>
      <Stack direction="row" gap="label" align="center">
        <IconButton name="back" label="Back" onPress={NOTHING} />
        <IconButton name="more" label="More" onPress={NOTHING} />
        <IconButton name="remove" label="One step less" onPress={NOTHING} />
        <IconButton name="add" label="One step more" onPress={NOTHING} />
        <IconButton name="remove" label="Remove member" tone="danger" onPress={NOTHING} />
        <IconButton name="pin" label="Pin" size="small" tone="muted" onPress={NOTHING} />
      </Stack>
      <Choice options={RESERVE} value="2" onChange={NOTHING} numeric testID="kit-segmented" />
      <Stack direction="row" gap="label" wrap>
        <Chip label="Quads" selected onPress={NOTHING} testID="kit-chip-on" />
        <Chip label="Hamstrings" selected={false} onPress={NOTHING} testID="kit-chip-off" />
        <Chip label="Barbell" selected={false} />
        <Chip label="A full gym" icon="add" selected={false} onPress={NOTHING} />
      </Stack>
      <Field label="Name" hint="As it reads in your plan">
        <Input value="Lower A" onChangeText={NOTHING} testID="kit-input" />
      </Field>
      <Field label="Notes" error="Too long: 2000 characters at most">
        <Input value="" placeholder="Anything to remember" invalid onChangeText={NOTHING} />
      </Field>
      <ConfirmButton title="Delete" onConfirm={async () => {}} testID="kit-confirm" />
    </Stack>
  )
}

function Section({
  title,
  children,
}: {
  readonly title: string
  readonly children: React.ReactNode
}): React.JSX.Element {
  return (
    <Stack gap="group">
      <Text variant="heading">{title}</Text>
      {children}
    </Stack>
  )
}
