import { describe, expect, test } from 'bun:test'
import { Glob } from 'bun'
import { join } from 'node:path'

/**
 * Only the kit styles, space belongs to the parent, and colour keeps one meaning each (ADR-0034,
 * ADR-0033): held by reading the app's source, as `unit-conversions.test.ts` holds units. A rule
 * broken on purpose goes in `ALLOWED` with its reason, and an entry nothing breaks any more fails,
 * so the list only ever shrinks. See docs/10-testing.md, "Guards over the whole repository".
 */

const ROOT = join(import.meta.dir, '..')
const APP = 'apps/app'
const KIT = `${APP}/src/ui/`

const RULE_NAMES = [
  'colour',
  'react-native',
  'area-part',
  'margin',
  'negative',
  'area-colour',
  'style',
] as const
type Rule = (typeof RULE_NAMES)[number]

/** Where an area of the app keeps its parts: composed of the kit's, never styled themselves. */
const AREA_PARTS = ['session', 'plan', 'library', 'progress'].map((area) => `${KIT}${area}/`)

/**
 * Each rule: what it says, the files it reads, and what it refuses. A pattern is matched against
 * the whole file with its comments blanked, so an import over several lines is still one import.
 */
const RULES: Record<Rule, { says: string; reads: (file: string) => boolean; refuses: RegExp }> = {
  colour: {
    says: 'a colour is written in src/ui/tokens.ts and nowhere else',
    reads: (file) => file !== `${KIT}tokens.ts` && !file.endsWith('.generated.ts'),
    refuses: /['"`]#[\da-f]{3,8}['"`]|\b(?:rgba?|hsla?)\(/giu,
  },
  'react-native': {
    says: 'StyleSheet, View and Text come from react-native only inside the kit, src/ui',
    reads: (file) => !file.startsWith(KIT),
    refuses:
      /import\s*\{[^}]*\b(?:StyleSheet|View|Text)\b[^}]*\}\s*from\s*'react-native'|import\s*\*\s*as\s+\w+\s+from\s*'react-native'|require\(\s*'react-native'\s*\)/gu,
  },
  'area-part': {
    says: "an area's parts are composed of the kit's, and style nothing themselves",
    reads: (file) => AREA_PARTS.some((folder) => file.startsWith(folder)),
    refuses: /import\s*\{[^}]*\bStyleSheet\b[^}]*\}\s*from\s*'react-native'/gu,
  },
  margin: {
    says: 'a kit part has no outer margin: the Stack holding it sets the gap',
    reads: (file) => file.startsWith(KIT),
    refuses: /['"]?\bmargin[A-Za-z]*['"]?\s*:/gu,
  },
  negative: {
    says: 'no style pulls a part past its box with a negative value',
    reads: (file) => file.startsWith(KIT),
    refuses: /\b[a-zA-Z]+['"]?[ \t]*:[ \t]*-[ \t]*[\w(]/gu,
  },
  'area-colour': {
    says: "an area's colour fills its tile, a mix's segment or a legend's dot, and nothing else",
    // The session's area block joins these when the train phase draws it.
    reads: (file) => ![`${KIT}art/area-tile.tsx`, `${KIT}art/area-mix.tsx`].includes(file),
    refuses: /\bart\.area\b|\barea\b[^}]*\}\s*=\s*art\b/gu,
  },
  style: {
    says: 'a screen hands a kit part no style: it gets a prop, or a new part, instead',
    reads: (file) => !file.startsWith(KIT),
    refuses: /\b\w*[sS]tyle=\{/gu,
  },
}

/** Until the phase of the redesign named redraws it from the kit's parts. */
const untilPhase = (file: string, phase: string): { file: string; rule: Rule; why: string } => ({
  file: `${KIT}${file}`,
  rule: 'area-part',
  why: `Styled itself before the kit existed; the ${phase} phase redraws it from the kit's parts.`,
})

/** Broken on purpose, each with why. Nothing else is. */
const ALLOWED: readonly { file: string; rule: Rule; why: string }[] = [
  {
    file: `${APP}/app/(app)/_layout.tsx`,
    rule: 'react-native',
    why: "The shell's tab bar and sidebar, laid out here until the shell phase makes them the kit's dock and sidebar.",
  },
  {
    file: `${APP}/app/(app)/_layout.tsx`,
    rule: 'style',
    why: 'The same shell, and its hidden tab triggers, until the shell phase.',
  },
  ...(['margin', 'negative'] as const).flatMap((rule) => [
    {
      file: `${KIT}rows/row.tsx`,
      rule,
      why: 'A row open beside its list: its ground raised past the text, as the mocks draw it, so its title keeps the edge.',
    },
    {
      file: `${KIT}session/up-next.tsx`,
      rule,
      why: "The current entry, raised as a current row is, until the train phase draws the day's list as rows.",
    },
    {
      file: `${KIT}session/return-bar.tsx`,
      rule,
      why: 'The return bar across the foot of a phone, until the shell phase puts Resume on the dock.',
    },
    {
      file: `${KIT}controls/filters.tsx`,
      rule,
      why: "A filter's segment laid over its neighbour's line, so two borders read as one, until the exercises phase redraws the filters.",
    },
  ]),
  {
    file: `${KIT}art/brand.tsx`,
    rule: 'margin',
    why: "The mark beside a title, centred on the title's capitals rather than its line box (#61).",
  },
  ...(
    [
      'session/rest-control.tsx',
      'session/set-marks.tsx',
      'session/session-header.tsx',
      'session/up-next.tsx',
      'session/return-bar.tsx',
      'session/week-strip.tsx',
    ] as const
  ).map((file) => untilPhase(file, 'train')),
  ...(
    [
      'library/muscle-picker.tsx',
      'library/video-player.tsx',
      'progress/meter.tsx',
      'progress/progress-trend.tsx',
    ] as const
  ).map((file) => untilPhase(file, 'exercises and progress')),
]

const SOURCE = new Glob(`${APP}/{app,src}/**/*.{ts,tsx}`)

/** The source with its comments blanked to spaces, newlines kept, so a match keeps its line. */
const withoutComments = (source: string): string =>
  source.replaceAll(/\/\*[\s\S]*?\*\/|(?<![:'"`])\/\/[^\n]*/gu, (comment) =>
    comment.replaceAll(/[^\n]/gu, ' '),
  )

/** Every match of each rule, as `file:line: text`, by rule and then by file. */
async function findings(): Promise<Map<Rule, Map<string, string[]>>> {
  const found = new Map<Rule, Map<string, string[]>>(RULE_NAMES.map((rule) => [rule, new Map()]))
  for await (const file of SOURCE.scan({ cwd: ROOT })) {
    if (/\.test\.tsx?$/u.test(file)) continue
    const code = withoutComments(await Bun.file(join(ROOT, file)).text())
    const lines = code.split('\n')
    for (const rule of RULE_NAMES) {
      const { reads, refuses } = RULES[rule]
      if (!reads(file)) continue
      const hits = [...code.matchAll(refuses)].map((match) => {
        const line = code.slice(0, match.index).split('\n').length
        return `${file}:${String(line)}: ${(lines[line - 1] ?? '').trim()}`
      })
      if (hits.length > 0) found.get(rule)?.set(file, hits)
    }
  }
  return found
}

const allowed = (rule: Rule, file: string): boolean =>
  ALLOWED.some((entry) => entry.rule === rule && entry.file === file)

describe('only the kit styles (ADR-0034)', () => {
  for (const rule of RULE_NAMES) {
    test(RULES[rule].says, async () => {
      const found = (await findings()).get(rule) ?? new Map<string, string[]>()
      const broken = [...found].filter(([file]) => !allowed(rule, file)).flatMap(([, hits]) => hits)
      expect(broken).toEqual([])
    })
  }

  test('allows nothing that is no longer broken', async () => {
    const found = await findings()
    const stale = ALLOWED.filter((entry) => found.get(entry.rule)?.has(entry.file) !== true).map(
      (entry) => `${entry.file} (${entry.rule}): nothing here breaks it now; drop the entry`,
    )
    expect(stale).toEqual([])
  })
})
