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

const RULE_NAMES = ['colour', 'react-native', 'margin', 'negative', 'area-colour', 'style'] as const
type Rule = (typeof RULE_NAMES)[number]

/** Each rule: what it says, the files it reads, and the line it refuses. */
const RULES: Record<Rule, { says: string; reads: (file: string) => boolean; refuses: RegExp }> = {
  colour: {
    says: 'a colour is written in src/ui/tokens.ts and nowhere else',
    reads: (file) => file !== `${KIT}tokens.ts` && !file.endsWith('.generated.ts'),
    refuses: /['"`]#[\da-f]{3,8}['"`]|\brgba?\(/iu,
  },
  'react-native': {
    says: 'StyleSheet, View and Text come from react-native only inside the kit, src/ui',
    reads: (file) => !file.startsWith(KIT),
    refuses: /import\s*\{[^}]*\b(?:StyleSheet|View|Text)\b[^}]*\}\s*from\s*'react-native'/u,
  },
  margin: {
    says: 'a kit part has no outer margin: the Stack holding it sets the gap',
    reads: (file) => file.startsWith(KIT),
    refuses: /\bmargin[A-Za-z]*\s*:/u,
  },
  negative: {
    says: 'no style pulls a part past its box with a negative value',
    reads: (file) => file.startsWith(KIT),
    refuses: /\b[a-zA-Z]+\s*:\s*-\s*[\w(]/u,
  },
  'area-colour': {
    says: "an area's colour fills its tile, a mix's segment or a legend's dot, and nothing else",
    reads: (file) =>
      ![
        `${KIT}art/area-tile.tsx`,
        `${KIT}art/area-mix.tsx`,
        `${KIT}layout/area-block.tsx`,
      ].includes(file),
    refuses: /\bart\.area\b/u,
  },
  style: {
    says: 'a screen hands a kit part no style: it gets a prop, or a new part, instead',
    reads: (file) => !file.startsWith(KIT),
    refuses: /\b(?:style|contentContainerStyle)=\{/u,
  },
}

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
      why: "A filter's segment laid over its neighbour's line, so two borders read as one.",
    },
  ]),
  {
    file: `${KIT}art/brand.tsx`,
    rule: 'margin',
    why: "The mark beside a title, centred on the title's capitals rather than its line box (#61).",
  },
]

const SOURCE = new Glob(`${APP}/{app,src}/**/*.{ts,tsx}`)

/** Every line each rule refuses, as `file:line: text`, by rule and then by file. */
async function findings(): Promise<Map<Rule, Map<string, string[]>>> {
  const found = new Map<Rule, Map<string, string[]>>(RULE_NAMES.map((rule) => [rule, new Map()]))
  for await (const file of SOURCE.scan({ cwd: ROOT })) {
    if (/\.test\.tsx?$/u.test(file)) continue
    const lines = (await Bun.file(join(ROOT, file)).text()).split('\n')
    for (const rule of RULE_NAMES) {
      const { reads, refuses } = RULES[rule]
      if (!reads(file)) continue
      const hits = lines.flatMap((line, at) =>
        refuses.test(line) && !/^\s*(?:\/\/|\*)/u.test(line)
          ? [`${file}:${String(at + 1)}: ${line.trim()}`]
          : [],
      )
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
