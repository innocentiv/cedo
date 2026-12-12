import { AREAS, AREA_LABELS, areaMix, bodyLoads, muscleSets } from '@cedo/contract'
import {
  AreaLegend,
  AreaMix,
  AreaTile,
  BodyMap,
  ICON_NAMES,
  Icon,
  Screen,
  Stack,
  Text,
} from '../src/ui/index.ts'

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
