import {
  type RestPlace,
  type TrackingMode,
  describeProgression,
  formatWeight,
  effortPieces,
  joinMeta,
  hasTarget,
  restTitle,
  ruleSentence,
  setNames,
  setTargetOf,
} from '@cedo/contract'
import type { EntryDraft } from '../../lib/plan-draft.ts'
import { useWeightUnit } from '../../lib/weight-unit.ts'
import { Help, Label, Section } from './entry-section.tsx'
import type { EntryTargetView } from './sets-field.tsx'
import { InlineProse } from '../prose.tsx'
import { Stack } from '../layout/stack.tsx'
import { type ChangeTarget, NextSession } from './target-change.tsx'
import { Text } from '../text.tsx'

/**
 * An entry of a plan the viewer only reads (docs/08-frontend.md, "Editing a workout"): the same
 * sections, said rather than edited — but **Your next session** and **Change** are still theirs: a
 * target is its person's, not the plan's.
 */
export function EntryRead({
  entry,
  rest,
  tracking,
  own,
  change,
  testID,
}: {
  readonly entry: EntryDraft
  /** Where its rest falls in its day — see `restPlace`. */
  readonly rest: RestPlace
  readonly tracking: TrackingMode
  readonly own: EntryTargetView | null
  readonly change: ChangeTarget | null
  readonly testID: string
}): React.JSX.Element {
  const unit = useWeightUnit()
  const rule = entry.progression
  const kg = (g: number) => formatWeight(g, unit)
  const names = setNames(entry.sets)
  const lines = entry.sets.map((set, at) => ({
    name: names[at] ?? '',
    said: joinMeta(effortPieces(setTargetOf(set), tracking, unit)),
  }))
  return (
    <Stack gap="section" testID={testID}>
      <Section title="Progression">
        <Text variant="rowTitle" testID={`${testID}-rule`}>
          {describeProgression(rule, kg)}
        </Text>
        <Help testID={`${testID}-progression-summary`}>{ruleSentence(rule, kg)}</Help>
      </Section>
      <Section title="Sets">
        {/* Two columns, so every set's numbers start on one edge: a line's name, then what it asks. */}
        <Stack direction="row" gap="group">
          <Stack gap="tight">
            {lines.map((line) => (
              <Text key={line.name} tone="muted">
                {line.name}
              </Text>
            ))}
          </Stack>
          <Stack gap="tight">
            {lines.map((line) => (
              <Text key={line.name}>{line.said}</Text>
            ))}
          </Stack>
        </Stack>
        {hasTarget(rule) ? (
          <Stack gap="label">
            <Label>Your next session</Label>
            <NextSession
              rule={rule}
              tracking={tracking}
              target={own?.target ?? null}
              change={change}
              testID={testID}
            />
          </Stack>
        ) : null}
      </Section>
      <Section title="Rest and superset">
        <Text testID={`${testID}-rest-said`}>
          {[
            restTitle(entry.restSeconds, rest),
            entry.supersetGroup === null ? null : `superset ${entry.supersetGroup}`,
          ]
            .filter((part) => part !== null)
            .join(' · ')}
        </Text>
      </Section>
      {entry.cue === null || entry.cue === '' ? null : (
        <Section title="Cue">
          <InlineProse text={entry.cue} />
        </Section>
      )}
    </Stack>
  )
}
