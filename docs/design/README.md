# The design

This is how cedo looks, and the rules that keep it looking like one app. The rules were settled on
the design canvas in December 2026. [The design refresh plan](../ux/2026-12-design-refresh-plan.md) brought the app to them, screen by
screen; `docs/08-frontend.md`, "The look", points here. To change the design, follow
[the playbook](../playbooks/change-the-design.md).

## Where things are

| What | Where |
| --- | --- |
| UI icons, one SVG per meaning, solid, drawn in `currentColor` | `apps/app/assets/design/icons/`, with `manifest.json` giving each name its one meaning |
| The six area glyphs | `apps/app/assets/design/areas/` |
| The body map: front and back in one SVG, a path per muscle segment | `apps/app/assets/design/body/body.svg`, with `map.json` naming each segment's muscle by the contract's slug |
| The approved screens, as standalone pages | `docs/design/mocks/`, listed below |
| The kit itself: every icon, tile, body map size, colour and control | [design-kit](mocks/design-kit.html) and [body-map](mocks/body-map.html) |

The SVG files are the sources. The app never loads them at run time: a script compiles them to path
data that `react-native-svg` draws, so the same shapes reach the web app and the iPhone app, and the
offline shell needs nothing extra (see the plan, "Assets").

The phone mocks are 390 px frames. The desktop mocks, in `mocks/desktop/`, are 1280 wide (a few at 768),
and show the same screens from 768 up: the sidebar instead of the dock, panes beside lists, centred
sheets and anchored menus. Together they show the look and the layout of each screen, with invented
data. They do not show loading, error, empty or desktop states, and a few functions the app has are
missing from them: where a mock and the app disagree about what a screen can do, the app wins, and
the function is drawn with the kit's parts.

| Row | Mocks |
| --- | --- |
| Train | [today](mocks/today.html), [today-running](mocks/today-running.html), [session](mocks/session.html), [session-menu](mocks/session-menu.html), [how-to](mocks/how-to.html), [finished](mocks/finished.html) |
| Plan | [workouts](mocks/workouts.html), [workouts-scope](mocks/workouts-scope.html), [workouts-empty](mocks/workouts-empty.html), [workout](mocks/workout.html), [workout-menu](mocks/workout-menu.html), [workout-shared](mocks/workout-shared.html), [workout-new](mocks/workout-new.html), [workout-refused](mocks/workout-refused.html), [entry](mocks/entry.html), [entry-manual](mocks/entry-manual.html), [entry-read](mocks/entry-read.html), [add-to-day](mocks/add-to-day.html), [add-to-day-search](mocks/add-to-day-search.html) |
| Exercises and progress | [exercises](mocks/exercises.html), [exercise](mocks/exercise.html), [exercise-edit](mocks/exercise-edit.html), [progress](mocks/progress.html) |
| Athletes | [athletes](mocks/athletes.html), [athlete](mocks/athlete.html), [athlete-session](mocks/athlete-session.html), [athlete-exercise](mocks/athlete-exercise.html) |
| Settings and signing in | [settings](mocks/settings.html), [settings-equipment](mocks/settings-equipment.html), [settings-groups](mocks/settings-groups.html), [settings-group](mocks/settings-group.html), [settings-tokens](mocks/settings-tokens.html), [settings-connect](mocks/settings-connect.html), [settings-data](mocks/settings-data.html), [settings-import](mocks/settings-import.html), [auth-server](mocks/auth-server.html), [auth-login](mocks/auth-login.html), [auth-register](mocks/auth-register.html) |

The desktop:

| Row | Mocks |
| --- | --- |
| Train | [today](mocks/desktop/today.html), [today-running](mocks/desktop/today-running.html), [session](mocks/desktop/session.html), [session-menu](mocks/desktop/session-menu.html), [how-to](mocks/desktop/how-to.html), [finished](mocks/desktop/finished.html), [today-768](mocks/desktop/today-768.html), [session-768](mocks/desktop/session-768.html) |
| Plan | [workouts](mocks/desktop/workouts.html), [workouts-scope](mocks/desktop/workouts-scope.html), [workout](mocks/desktop/workout.html), [workout-menu](mocks/desktop/workout-menu.html), [workout-shared](mocks/desktop/workout-shared.html), [workout-refused](mocks/desktop/workout-refused.html), [add-to-day](mocks/desktop/add-to-day.html) |
| Exercises and progress | [exercises](mocks/desktop/exercises.html), [exercise-edit](mocks/desktop/exercise-edit.html), [progress](mocks/desktop/progress.html), [exercises-768](mocks/desktop/exercises-768.html) |
| Athletes | [athletes](mocks/desktop/athletes.html), [athlete-session](mocks/desktop/athlete-session.html), [athlete-exercise](mocks/desktop/athlete-exercise.html) |
| Settings and signing in | [settings](mocks/desktop/settings.html), [settings-equipment](mocks/desktop/settings-equipment.html), [settings-group](mocks/desktop/settings-group.html), [settings-connect](mocks/desktop/settings-connect.html), [settings-tokens](mocks/desktop/settings-tokens.html), [auth-login](mocks/desktop/auth-login.html), [auth-register](mocks/desktop/auth-register.html) |

On a wide screen a row that opens a pane beside its list has no chevron, since it does not open
another screen, and the row open in the pane is marked with the raised colour. A set reads
"5 × 107.5 kg" everywhere, as the contract writes it.

## Colour, one meaning each

- **Yellow** `#f2b90f` is the one main action on a screen: the primary button, the set being
  logged, the tab you are on, the start button. Text and icons on yellow are ink `#1b1c1e`.
- **Area colour** says which body area an exercise trains. It is used only as the fill of an area
  tile, a segment of an area mix bar, or an 8 px legend dot, never on text, buttons or borders. The
  one exception: the block at the top of the running session is filled with the current exercise's
  area colour, with ink text and ink icons on it. The rest of that screen stays dark.
- **Chalk brightness** is an amount of work: the body map's fills, effort bars. Untouched is
  `#3e3f45`, as `body.svg` draws it.
- **Green** `#2fbf6c` is a personal best, always with the personal-best trophy. Never the letters
  "PB".
- **Red** `#e0393e` is destructive or an error, nothing else.
- Everything else is neutral: page `#1b1c1e`, card `#25262a`, raised `#303136`, line `#3a3b40`,
  text `#ece8e1`, muted `#a9a49b`.

| Area | Label | Colour |
| --- | --- | --- |
| legs | Legs | `#ff6b3d` |
| hips | Hips & hamstrings | `#2ec4b6` |
| back | Back | `#a98bff` |
| chest | Chest & shoulders | `#4ea8ff` |
| arms | Arms | `#ff7eb8` |
| core | Core | `#9bd55a` |

## Area tile: an exercise's identity

- An exercise's area is the area whose muscles carry the largest summed load. It is derived from
  the loads in the contract, never stored, and never chosen on a screen.
- Every exercise row, everywhere, starts with the area tile at 40. Compact chips and dense tables
  use 32. The exercise's own page puts a 96 tile in its header.
- The glyph never appears without its tile.

## Body map

- Always the front and back figures together, lit by chalk. Never one figure, and never coloured by
  area.
- 190 tall is the hero: Today's next workout, the session just finished, an exercise's page, the
  period on Progress.
- 96 sits beside a card: a workout's day, a session in a history list.
- 48 is a thumbnail at the right of an exercise row, only where you choose an exercise: the picker
  and the library. Elsewhere a row shows only its tile.
- A map's loads are the exercises' loads per muscle, weighted by sets, summed and scaled to the
  largest.

## Icons

- Only icons from the set, each name with the one meaning `manifest.json` gives it. If a screen
  needs a meaning the set lacks, draw the icon into the set first (see "Changing the design"); never
  borrow an icon that means something else.
- Sizes: 24 in headers, buttons and the dock; 20 inline with body text and in menus; 16 in meta
  lines and chips.
- An icon takes the colour of the text it sits with: chalk, muted, or ink on yellow. Never an area
  colour. An icon-only destructive button (remove a member, remove a weigh-in) is red.
- `chevron`, 16 and muted, ends every row that opens another screen, and nothing else: not a
  button, not a row that opens a sheet in place, not a row that expands.
- `check` marks the chosen item: 20 at the right of a chosen option in a list, 16 in ink at the
  left of a chosen chip.
- Steppers use `remove` (minus) and `add` (plus) in 44 icon buttons.

## Controls

- Icon-only button: a 44 square, flat, transparent, 1 px line border, radius 12, and always a
  spoken label.
- Buttons: primary is a yellow fill with an ink label; secondary is transparent with a 1 px line
  border and a chalk label; destructive is the same with a red label; ghost has no border. All flat,
  radius 12, 48 high (36 compact), an optional 20 icon left of the label.
- Segmented choice: one 1 px line box, radius 12; the chosen segment is chalk with ink text.
- Chip: 36 high, radius 12; chosen is a chalk fill with ink text and a 16 check; not chosen is a
  1 px line border.
- Inputs and the search field: 48 high, radius 12, 1 px line border, a chalk border when focused.

## The kit in code

What the app draws with, in `apps/app/src/ui/`, each drawn on the app's `/kit` route before a
screen uses it. Only these style (ADR-0034); `test/ui-style.test.ts` holds it.

| Part | Props that matter | Used by |
| --- | --- | --- |
| `Stack` | `direction`, `gap` (`tight` 2, `label` 8, `group` 12, `section` 24), `align`, `grow`, `busy` | every layout |
| `Text` | `variant` (title 34/38, titleCompact 26/30, heading 20/26, rowTitle 16/21, label, fieldLabel 14/18, meta 14/20, body, caption, mono, code — Menlo, something to copy exactly), `tone` | all text |
| `Button`, `NavButton` | `kind` (primary, secondary, destructive, ghost), `size` (compact 36, regular 48 — Log too, ADR-0033), `icon`, `value` (numerals at the far end: Log's `5 × 60 kg`) | every action with words |
| `IconButton` | `name`, `label` (spoken), `tone` (danger), `ink` (on an area's colour), `busy`: always the 44 square | back, close, undo, remove, the stepper |
| `TimerButton` | `clock`, `left` (the share still to run: its chalk bar), `adds` | the rest after a set |
| `AreaBlock` | `area` (null: the card's neutral ground) | the session's block: its header in ink, the exercise in focus |
| `Mark` | `look` (todo, next, done, best, waiting), `warmup` (its icon), `ink` | a set's mark |
| `ConfirmButton` | `kind` (destructive; primary for the one final step — Finish session), `icon`, `size` | every delete and leave that does not stand at a row's end |
| `RemoveButton` | `label`, `title` (said in place of the minus: Revoke) | a removal at a row's end, asked twice there: a plan's day or entry, a weigh-in, a member, a token |
| `Choice` → `Segmented` / `Select` | `options`, `value`, `numeric` | a single choice: reps in reserve, a rule, a unit |
| `Chip` | `selected`, `onPress` (none: a tag, read), `icon` (before the label while not chosen: a shortcut's plus) | multi-select: muscles, equipment; what an exercise needs |
| `Field`, `Input`, `NumberInput`, `DimensionInput` | `label`, `hint`, `error`; a number's `unitInside`, the unit in its box after it (`40 kg`), where a set's name labels the pair; a count's `unit` (a muscle's `40 %`); a `DimensionInput`'s `label` `null` under a column's heading, its `placeholder` what empty means (No cap), `said` its name aloud | forms; every typed number in `type.field`, the display face |
| `MuscleLoadRow` | `name`, `load`, `onLoad`, `onRemove` | a chosen muscle on the exercise form: its name, its load in percent, the minus |
| `Row`, `List`, `Meta` | `lead`, `title`, `meta` (pieces, each with its own `testID` when a driver reads it), `trail`, `flag` (a piece of its own under the meta: missing equipment), `note` (a line of its own: a session's bests, an entry's rule and next target), `opens`, `chosen` (`counted`: the trail says it, a picker's order), `current`, `box` (plain, ringed in chalk, lined: a row boxed on its own); `List`'s `spaced` (groups, a group's gap about each rule) | every list; the text takes what the lead and trail leave and wraps there; `ExerciseRow` (its area's tile, its muscles and the small body map, a picker's + or count) and `OptionRow` are rows built on it; boxed, the session's day and its sets |
| `Setting` | `icon` (its place kept without one), `title`, `meta`, `trail` (a value read: the server's version), `children` (what sets it, under its name) | Settings' cards, beside the rows that open a screen of their own |
| `WeekDay` | `day` (the contract's `WeekDay`) | the week's strip, a mark per day |
| `Card` | `title`, `aside`, `hint` (its heading), `list`, `onPress`, `refused` (ringed in red: a plan the server would refuse) | a surface acted on as one; `PlanCard`, a plan in the list, its name, its meta and its areas' mix |
| `Section` | `title`, `line`, `action` | the parts of a screen |
| `Columns` | `main`, `side`, `narrow`, `stacked` (one column whatever the width) | two columns that are a part of a page: the review; an athlete's, stacked in the pane |
| `Sheet` | `title`, `lead` (a tile before it), `floor` (it holds cards; a sheet is over a screen, so `/kit` draws none), `onClose` | menus, how-to, filters, an exercise over the library |
| `Well` | — | something read inside a card or sheet: a workout's notes (`Prose` `well`), a cue |
| `Stats` | `stats` (value, label, `icon`, `tone` best) | what something came to: a finished session's time, sets, bests |
| `MuscleBars` | `bars` (the contract's `muscleBars`) | the muscles a session worked most, a bar each |
| `SetRow` | `label`, `warmup`, `effort`, `rest`, `best`, `open` | a set of a finished session, opened to be fixed |
| `MuscleShares` | `muscles`, `loads`, `bars` (the body over each muscle and its bar) | what an exercise works: the body map beside each muscle's share; on its page, with bars |
| `TopHeader`, `PushedHeader` | `title`, `action`; `onBack` | a tab's top screen; a screen pushed onto it |
| `Dock`, `DockTab`, `StartButton` | `shown`, `start`; `label`, `icon`, `isFocused`; `label`, `clock`, `shape` (dock, wide) | the phone's shell |
| `Sidebar`, `SideTab`, `SidebarName`, `SidebarAccount` | `head`, `start`, `foot`, `shown` | the shell from 768 up |
| `Avatar` | `name` | someone, or a group, before their name: the account at the sidebar's foot, an athlete's row, a group's and its members' |
| `AreaTile`, `AreaMix`, `BodyMap`, `Icon` | `area` / `shares` / `loads`, `size`; an `Icon`'s `said`, where the glyph alone says it | the art (ADR-0033, ADR-0035) |

## Navigation

- On a phone, every top-level screen (Today, Workouts, Exercises, Progress, Athletes) has the same
  dock: a floating bar at the bottom over a fade from the page colour, five labelled tabs, and the
  round yellow start button. The tab you are on has a yellow icon and a chalk label; the others are
  muted. While a session runs, the start button resumes it.
- The Athletes tab shows only when someone shares their training with you.
- Settings is the settings button in Today's header on a phone. On a wider screen it stays in the
  sidebar.
- A top-level header is the title in Barlow Condensed 34/38 700 and its buttons on the right. No
  back and no logo.
- A pushed screen's header is back, the title in Barlow Condensed 26/30 700, optional text on the
  right (a running clock), and an optional more button that opens a menu of labelled rows. On the
  running session it sits on the area-coloured block, in ink.
- A sheet has a grab handle, its title in Barlow Condensed 26/30 700 (an exercise's sheet puts its
  40 tile first), and a close button at the right.
- Pushed screens and sheets have no dock.
- As built, the dock sits under the page rather than over it: the page ends above the dock, so it
  needs no fade, and nothing scrolls beneath a tab a thumb is reaching for.

## Type and copy

- Barlow for text; Barlow Condensed for titles and every number, with tabular figures; Menlo for
  something to copy exactly — a token, an address, a client's configuration.
- Sentence case. No all-caps labels, no eyebrow labels above headings, and no "A · B · C" meta
  strings: meta is separate pieces laid out with space between them.
- A button says what happens ("Log set", "Finish session"), and an action keeps the same word
  everywhere.
- Show only data cedo has. A plan is a sequence, so a calendar day never shows a future workout. No
  estimated durations, and no counts invented for show.

## Layout

- The page has 16 at the sides. A card is the surface colour, radius 20, padding 16.
- A section heading is Barlow 20/26 600, sentence case, with an optional 14/19 muted line under it.
  A group label or field label is 14/18 600 muted.
- The rows of a list are separated by 1 px lines, not boxed one by one.
- An exercise row: the 40 tile, the name (600) and its meta lines, the 48 body map only in the
  library and the picker, then the chevron when the row opens a screen.
- A history row: the day's name (17/600), date, time and sets in muted, the personal bests in green
  with the trophy, then the 96 body map and the chevron.
- Space belongs to the parent: a component has no outer margin, and the container that holds it
  sets the gap (ADR-0034).

## The mocks' world

The mocks use invented people only. Today is Saturday 12 December 2026. Avery (@avery) is signed in,
trains Upper / Lower — Block 2 (Lower A, Upper A, Lower B, Upper B) in their personal group, and is
an editor of Northside Barbell Club (Avery and Alice Moreau edit; Sam Rivera and Bob Tanaka read).
Sam, Alice and Bob share their training with the club, so they are Avery's athletes. The server is
`cedo.example.com`. A new mock reuses this world.
