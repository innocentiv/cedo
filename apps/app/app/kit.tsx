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
 * before any screen uses it: the route sweep renders it, and `bun run shot /kit --anonymous`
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

export default function Kit(): React.JSX.Element {
  return (
    <Screen title="The design kit" testID="kit-screen">
      <Stack gap="xl">
        <Section title="Body areas">
          {AREAS.map((area) => (
            <Stack key={area} direction="row" align="flex-end" gap="sm">
              <AreaTile area={area} size={96} testID={`kit-tile-${area}`} />
              <AreaTile area={area} size={48} />
              <AreaTile area={area} size={40} />
              <AreaTile area={area} size={32} />
              <Text variant="label">{AREA_LABELS[area]}</Text>
            </Stack>
          ))}
        </Section>
        <Section title="A mix of areas">
          <AreaMix mix={areaMix(DAY)} testID="kit-mix" />
          <AreaLegend mix={areaMix(DAY)} />
        </Section>
        <Section title="Body map">
          <Stack direction="row" align="flex-end" gap="md" wrap>
            <BodyMap loads={bodyLoads(DAY)} size={190} testID="kit-body" />
            <BodyMap loads={bodyLoads(DAY)} size={96} />
            <BodyMap loads={bodyLoads(DAY)} size={48} />
            <BodyMap loads={{}} size={96} label="Nothing worked" />
          </Stack>
        </Section>
        <Section title="Icons">
          <Stack direction="row" gap="md" wrap>
            {ICON_NAMES.map((name) => (
              <Stack key={name} align="center" gap="xs">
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
    <Stack gap="md">
      <Text variant="heading">{title}</Text>
      {children}
    </Stack>
  )
}
