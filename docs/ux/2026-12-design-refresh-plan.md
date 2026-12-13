# Design refresh: the implementation plan

**Status:** agreed with the owner, 2026-12-12; every phase done on `design/refresh`, 2026-12-13,
for the owner to merge. The phone is checked installed after the merge.

The new design is settled: [the design](../design/README.md) gives its rules, and
`docs/design/mocks/` holds the 36 approved screens and the kit. This plan says how the app gets
there without losing a function, and how each step is proven before the next one builds on it.

It was written after reading the whole of `docs/`, and after five read-only sweeps of the code:
the frontend's structure, the test harness and drivers, the data each mock shows, and a
screen-by-screen comparison of every mock against the screen it replaces. Their findings are folded
in below; the inventories in "Per screen" come from them.

## What changes, and what does not

The redesign changes how things look and where a few of them sit. It does not change what cedo
does. Every rule stays in the contract and the API, and the 87 journeys stay the proof that the app
still does what it did. Four things do reach past the look:

1. **An exercise's area** is new derived data: a rule over muscle loads, so it lives in the
   contract, beside `musclesByLoad` and `mainMuscles`.
2. **Body maps and area tiles on sessions** need data the API does not send today. A set's
   exercise is only `{name, tracking}`, a session summary has no muscles, and Today's next day is a
   list of names. That is API work, with its own tests and perf guards.
3. **Navigation**: Settings leaves the tab bar on a phone and becomes a button in Today's header,
   and the dock gains the start button. The journeys that go to Settings change how they get there.
4. **Copy**: "PB" becomes the trophy with "personal best", and the "A · B · C" meta strings become
   separate pieces. The contract formatters that build those strings change shape, and so do the
   drivers that read them.

## Decisions

These are made here so the work can start, and the owner agreed them on 2026-12-12. Each is recorded
in an ADR in the phase that lands it.

### The six areas

- **The muscle to area table** is the one the train mocks used, the ones the owner approved first:
  legs (quadriceps, adductors, gastrocnemius, soleus, tibialis anterior); hips (glutes, hamstrings,
  hip flexors); back (lats, the three trapezius parts, rhomboids, teres major, erector spinae, neck
  extensors); chest (pectoralis, the three deltoids, serratus, rotator cuff, neck flexors); arms
  (biceps, brachialis, brachioradialis, triceps, both forearm groups); core (rectus abdominis,
  obliques, transverse abdominis, quadratus lumborum). The scratch generators disagreed on three
  muscles: rotator cuff, quadratus lumborum and neck flexors. This table settles them, and a
  contract test pins every one of the 34 slugs.
- **Ties** go to the area of the single most-loaded muscle, then to the order above.
- **A mix** (a day, a session, a period) weights each exercise's loads by its working sets: planned
  sets for a plan's day, logged working sets for a session. Shares are rounded so they add up to
  100. The bar draws every area; the legend lists the ones at 3% or more.
- **A body map's loads** are the same weighted sums per muscle, scaled to the largest.

### Where the data comes from

Data comes from the server, in the shapes a screen draws, as `GET /today` already does. A screen
never stitches reads together.

- `LoggedExercise` gains `area: Area | null`. The server computes it with the contract's `areaOf`,
  through the same visible relation that gives the name, so an exercise out of reach shows a neutral
  tile, as its name already shows "Unavailable exercise".
- `WorkoutSessionSummary` and `SessionDetail` gain `muscleSets: {muscle, sets}[]`, built the way
  the review already builds working sets per muscle (`review/sets.ts`), in one grouped query per
  page. This feeds the history rows, Finished and the coach's session view.
- `Today.week` becomes `{startedAt, muscleSets}[]`, so the week strip can draw each day.
  `WeekDay` gains the day of the month.
- `NextDay` gains its entries: name, area, working sets and today's target. The server already
  knows the next day and the targets, so this is one read, not three.
- `ExerciseHistoryEntry` gains `personalBest`, which `SetLog` already has.
- `WorkoutSummary` gains `muscleSets`: what the plan works over every day, as planned, so the
  plans list can draw each plan's areas. Found in the plan phase: the list mock draws them, and no
  read gave them. Two grouped queries for the page (`workout/worked.ts`).
- The review's muscle work gains the full per-muscle list for the period's body map. Today it stops
  at the top 12 plus the declined.
- The formatters that build meta strings (`sessionLine`, `entryLine`, `noteLine`, the reserve and
  progression words) return their pieces as a list. The app lays the pieces out; the MCP tools join
  them with `joinMeta`, so the AI reads the same words as before.

### What the mocks left out

Where a mock omits a function, the function stays and is drawn with the kit's parts. The sweeps
found these, and each is on its screen's checklist in "Per screen":

- renaming a workout or a day in place; "+ set" after the last set; sets waiting for a signal and
  the "Keep cedo open" notice; supersets in the session; the unavailable, done and ad-hoc logger
  states; duplicating a shared workout or exercise; the two-step confirm on every delete; the coach's
  history links; the equipment prompt; clear filters; every loading, error and empty state.
- **The exercise video stays an inline player** on the exercise's page and in How to. The mock's
  "Watch the video" button would be a behaviour change, so the button opens the same player in place.
- **The muscle picker keeps its chips** as the way to choose. The body map above them lights as
  muscles are picked, and does no more. Slivers like serratus are far under 44 px on a 300 px map,
  and the paths have no focus or name. A tappable map can come later, with its own accessibility.
- **The logger follows the mocks: 48 high**, like every other control. `docs/08-frontend.md` asks
  for 56 where a set is logged; ADR-0033 replaces that rule, and `LOG_CONTROL_HEIGHT` goes. The
  owner's condition is that it looks better, so the train phase checks it on the phone; if 48 reads
  worse there, the logger's height is one token to put back.

### Desktop and tablet

The approved mocks are phone frames, and the desktop is designed before it is built, the same way:
boards on the design canvas, out of the same kit, iterated with the owner until approved, then kept
in `docs/design/mocks/desktop/`. That is phase D, below. It starts from what the app does on a wide
screen today, which stays: one navigator with the sidebar from 768 up, two columns where a screen
has a side, the library's and the athletes' panes beside their lists, the entry's pane beside the
plan, sheets centred, the front door's 400 column. What it designs is how the kit sits there: the
sidebar with the tab icons, Settings and the account at its foot and start or resume at its top;
the session's area block across a column; body maps and day cards in two columns; where a 190 map
goes when there is a side column. Two widths are drawn: 1280 (the harness's tablet, and a laptop)
and 768, the narrowest wide layout.

It is verified like the phone: each screen phase compares the gallery's desktop frames with the
desktop mocks, the three desktop journeys stay green, and the gallery gains desktop states for every
pane the mocks draw.

### What goes

- The blue rest plate: the rest becomes an outlined control with a chalk progress bar, as in the
  session mock. `color.rest` goes.
- The white warm-up colour: a warm-up is marked with the warm-up icon. `color.warmup` goes.
- The return bar on a phone: the dock's start button says "Resume" while a session runs. The
  sidebar's return stays on a wide screen.
- The brand mark beside Today's date: a top-level header has no logo. The mark stays at the front
  door and in the sidebar.
- The thumbnail as an exercise row's identity: rows lead with the area tile. The video thumbnail
  stays on the exercise's page.
- The hand-drawn stroke icons, replaced by the solid set.

## Components

### How they are organised

Three layers, as now, with one rule each that a test can check:

| Layer | Holds | Rule |
| --- | --- | --- |
| `src/ui/` kit | Every part on the design-kit board: art, layout, controls, rows | The only code that styles. `StyleSheet`, `View` and `Text` from `react-native` appear here and nowhere else. Props speak in the kit's words (`kind`, `size`, `area`), never in a screen's. |
| `src/ui/<area>/` parts | Presentational parts of one area of the app: the logger, the entry editor, set marks | Composed only of kit parts. No `StyleSheet`, no hooks that read the API. |
| `src/lib/` and `app/` | Parts that read query hooks, and the routes | As now: hooks plus parts, no raw React Native, no rules. |

The kit is grouped by what it is, so a new part has one obvious home:

```
apps/app/src/ui/
  tokens.ts        every colour, size and space: the only numbers
  text.tsx         Text and its variants
  index.ts         the barrel: exports what a screen uses, nothing more (knip checks)
  art/             icon, area-tile, area-mix, body-map, brand, and the generated path data
  layout/          screen, stack, columns, card, section, sheet, list, header, dock, sidebar, area-block
  controls/        button (and IconButton), segmented, chip, input, number and dimension input,
                   stepper, confirm-button, filters
  rows/            row, and the rows built on it: exercise, history, set, option, settings
  session/ plan/ library/ progress/ settings/
                   the parts of one area, composed of the above
```

The domain parts that sit flat in `src/ui` today (`focus-logger`, `entry-editor`, `rule-field`,
`sets-field`, `target-change`, `reserve-rows`, `set-lines`, `up-next`, `last-set`,
`rest-control`, `set-marks`, `week-strip`, `progress-trend`, `muscle-picker`,
`equipment-picker` and the rest) move into their area's folder in one commit that changes nothing
else, so the diff of every later commit reads as design.

### Fewer parts

Most of the complexity today is the same shape drawn several ways. The sweep found six row shapes
(`ListRow`, `ExerciseRow`, `OptionRow`, the up-next row, `ReturnBar`, `NavItem`) and as many
ways to say "chosen". The kit has one of each:

- **`Row`** is the only row. It has slots: `lead` (a tile, avatar or icon), `title`, `meta` (a
  list of pieces), `trail` (a body map, a value, a chip), and either `opens` (the chevron) or
  `chosen` (the check). Its rows are a few lines each: `ExerciseRow` fills `lead` with the
  exercise's tile, and so on. A list of rows is a `List`, which draws the 1 px lines between them.
  The lead renders no text, so a row's first line of text is still its title, which four drivers
  rely on.
- **Chosen** is one look in three sizes: the segmented choice, the chip, the option row. All take
  `aria-selected` (or `aria-checked`) from the same prop, which the drivers read.
- **Headers** are two: `TopHeader` and `PushedHeader`. `Screen` takes one or the other, and the
  session's `AreaBlock` holds a `PushedHeader` drawn in ink.
- **Buttons** are one `Button` with `kind` (primary, secondary, destructive, ghost) and
  `compact`, and one `IconButton`. `raised`, `small` and the pill go.
- **Confirming** is one `ConfirmButton` (ask twice, Cancel beside it), used by every delete and
  remove. The mocks drew it three ways; the kit draws it once.
- **Meta** is one part: a list of pieces, with an optional icon each, laid out with space between.
  It replaces every string joined with " · ".

The parts that leave: `ListRow`, `Thumbnail` as a row's lead, `ReturnBar` on a phone, `PinButton`
and the inline `OwnershipLine` (pin and transfer move into the more menu, as in the workout mock),
`SessionHeader` as its own part, `NavItem` (the dock's tab is its own part), and `raised` icon
buttons.

### Keeping functions short

The repo's ceiling is 120 lines for a component. The body map is 34 muscles and 88 paths, so it is
data, not markup: `body-map.tsx` maps over the generated paths and is about thirty lines. The dock,
the tile and the headers are each a screenful. A part that grows past the ceiling has a rule in it,
and the rule goes to the contract.

## Assets

The SVG files in `apps/app/assets/design/` are the sources. `react-native-svg` cannot read class
names or `<style>`, and the body map uses both, so the files are compiled, not loaded:

- `scripts/design-assets.ts` reads the three folders and writes `src/ui/art/*.generated.ts`: for
  each icon its view box and its paths with their tone (solid or tinted); for each area glyph the
  same; for the body map each muscle's paths, the skin, and the lines. It follows
  `scripts/chime-wav.ts`: the output is committed, and a test fails when it differs from what the
  script would write now. Editing an SVG without running the script fails the gate.
- A second test checks the body map against the contract: every `MuscleSlug` has at least one
  path, and every path names a slug that exists. It also checks that every area has a glyph and that
  the generated icon names are exactly the manifest's.
- `Icon` is typed by the generated names, so a misspelt icon fails `tsc`.
- Nothing new is installed. `react-native-svg` is already in `docs/dependencies.md`; its row's
  text changes to say it draws the kit. `react-native-svg-transformer` was the alternative: it
  needs a Metro transform and a dependency, and still cannot draw the body map's classes on native.
- Nothing is fetched at run time, so the offline shell needs no change, and Hermes runs nothing new.
- The body map is the one cost to watch on the phone: a library page draws 25 maps of 88 paths.
  The asset phase measures it on the simulator. If it is slow, the generator also writes one
  combined path for the unlit muscles, so a small map is the skin, that path, and only the lit
  muscles.

The mocks stay in `docs/design/mocks/` as the record of what was approved. They are about 4 MB, a
little over 1 MB compressed, because each page carries its body maps inline. They open in a browser
straight from the repo; they load Barlow from Google Fonts when online, and fall back to a system
face offline.

## Space

The rule: **space belongs to the parent.** A component has no outer margin. The container that
holds components sets the gap between them, and a container's padding is its own. With that, a part
looks the same wherever it is put, and a screen is a tree of containers with gaps, not a list of
fixes.

- **Gaps come in four sizes**, named for what they separate, and these are the only gaps a screen
  or a domain part may choose: `tight` (2, a title and its meta line), `label` (8, a label and
  what it labels, an icon and its text), `group` (12, the items of one group) and `section` (24,
  the sections of a screen). The mocks use these four almost everywhere; the odd 6s and 10s sit
  inside kit parts (a chip's icon and label), where the kit keeps its own measurements.
- **Padding belongs to four containers**: the screen (16 at the sides, and room for the dock at the
  foot), the card (16), the sheet (16) and the dock. Nothing else is padded from outside.
- **A row pads itself vertically, never horizontally.** It lines up with the container's edge.
  The lines between rows span the container's content. That removes the bleed: today a card's rows
  pull themselves out with a negative margin in four places (`card`, `exercise-row`, `up-next`,
  `return-bar`). In the new kit a card holding a list is `Card list`, which pads its sides and
  lets the rows run edge to edge inside it.
- **No escape hatch.** `Stack`'s `style` prop goes (it has three uses, all in the root layout,
  which becomes kit parts). A screen that needs a layout the kit does not have gets a new prop or a
  new part, added to the design-kit board first.
- **Icons sit on their box.** Today icons pull themselves outward with negative margins to line up
  with text. The new icons are drawn to their box, and `IconButton` centres them in 44.

A test, `test/ui-style.test.ts`, holds the rule the way `unit-conversions.test.ts` holds units. It
reads the app's source and fails on:

1. a colour literal outside `tokens.ts`;
2. `StyleSheet`, `View` or `Text` from `react-native` outside the kit folders;
3. a `margin` of any kind in the kit, or a negative value in a style;
4. an area colour read anywhere but `art/area-tile.tsx`, `art/area-mix.tsx` and
   `layout/area-block.tsx`, which is how "area colour is never on text, buttons or borders" is held
   by a test and not by memory;
5. `style=` passed to a kit part from outside the kit.

Each has an allowlist with a reason per entry, as the coverage baseline has. It starts empty.

## Verifying that nothing was lost

Behaviour is tested where it lives: the contract (T1) and the API (T2) do not change in a restyle.
What could break is the app's wiring, and the journeys are that proof.

- **The journeys stay put.** A phase that only restyles changes no line of `journeys.e2e.ts`; a
  driver may change how it finds a thing, never what a journey asks of it. The diff of
  `journeys.e2e.ts` against `main` is part of every review. Where a journey does change (going to
  Settings), the change is the new way a person gets there, and the review says so.
- **Test ids stay.** Every id a driver reads keeps its name, including the derived ones
  (`-name`, `-confirm`, `-reserve-N`, `-sets-s*`) and the accessible names (`Set 2, done`,
  `Pin`, `Show all`, `aria-busy`, `aria-selected`). `NavItem` derives `nav-*` from its label
  today; the dock passes it explicitly, so a label change cannot rename an id.
- **The structure the drivers lean on stays**, or the driver changes in the same commit: `fix-set`
  directly after its row, a row's caption the sibling of its `-name`, the notes fold two parents
  up, the row title as the first line. The tests sweep listed each one with its file and line.
- **Before and after.** Before any app code changes, the gallery is taken on `main` and kept in
  `.artifacts/gallery-main/`. The gallery wipes its own folder, so the first task gives it
  `--out <dir>`, and a `--before <dir>` that puts the old frame beside the new one in
  `index.html`. Each phase ends with a gallery, read frame by frame against the old one and the
  mock. The harness phone is 420 wide, not the mock's 390, so the comparison is by eye, not by pixel.
- **The phone.** The dock floats over the home indicator, and the iPhone's installed app is the only
  place its insets are real. The shell phase is not done until it has been seen installed, opened
  twice, as `CLAUDE.md` describes. The native app is checked on the simulator at the asset phase
  (body map cost) and at the end (the smoke test in `docs/08-frontend.md`).

## Testing the new parts

Components are never unit-tested (ADR-0017), and that does not change. Each new thing is tested at
the tier where its logic is:

| What | Tier | How |
| --- | --- | --- |
| `AREA_OF_MUSCLE`, `areaOf`, `areaMix`, `bodyLoads`, `joinMeta`, the meta formatters | T1 contract | Unit tests, every slug, ties, rounding to 100, empty input |
| `LoggedExercise.area`, `muscleSets`, `NextDay` entries, `personalBest` on history | T2 API | Through `app.handle`; an exercise out of reach adds nothing and shows no area (`membership-lost.test.ts`); query counts in `bun run perf` |
| Generated assets | T1 repo | Fresh against the script; slugs against the contract; areas and icons complete |
| The style rules | T1 repo | `test/ui-style.test.ts` |
| Every kit part, in every state | T3 | A `/kit` route that draws the whole design-kit board from the real parts, with no data. The route sweep renders it (no console error, no error boundary), `bun run shot /kit` photographs it, and the gallery keeps a frame of it to read against `mocks/design-kit.html`. |
| What the new parts do | T3 | Through drivers: the tile names its area aloud ("Legs"), so a journey can ask the library which area Back Squat shows and expect the contract's answer; the dock's start button starts or resumes; the Settings button in Today's header opens Settings |

The `/kit` route sits outside the signed-in tabs, holds no data and is linked from nowhere. It is
the place to see a part change before any screen uses it, and the place a new part is drawn first.

## E2E changes

| Driver | Change |
| --- | --- |
| `nav.ts` | `settings` goes through Today's header on a phone and the sidebar on a wide screen; `start()` and `resume()` press the dock's button; `offered()` lists five tabs |
| `today.ts` | History rows read the day's name, the meta pieces and the personal bests (trophy, "5 personal bests") instead of `A \| Sat 25 Oct · 0 min · 1 set \| PB`; the next day reads its entries |
| `session.ts` | The rest control's copy and ids stay; set marks keep their spoken names; the header moves into the area block, with the same ids |
| `library.ts`, `picker.ts` | Rows keep `-name`; the caption read by sibling is checked; `filtersFullWidth` and `filtersInView` hold under the new filter bar or change with it |
| `settings.ts`, `groups.ts`, `equipment.ts` | The settings rows merge each label with its button; the button's id moves onto the row, so the drivers' calls stay |
| `today.ts`, `fix.ts`, `notes.ts`, `plan.ts` | The " · " in strings they compare becomes the pieces' own order |
| `routes.e2e.ts` | Adds `/kit` to the sweep |
| `gallery.ts` | `--out`, `--before`, a `kit` state, and a state for each mock not yet photographed (`workouts-empty`, `workout-refused`, `entry-manual`, `entry-read`, `add-to-day-search`) |

## ADRs and docs

**New ADRs**, each written in the phase that first acts on it:

- **0033 — Colour says one thing each, and an exercise is shown by its body area.** The meanings
  above; area as a rule in the contract, never stored; the solid icon set; the dock, with Settings
  in Today's header on a phone; rest and warm-up no longer have colours. Rejected: storing an area
  per exercise (it drifts from the loads), colouring the body map by area (two meanings in one
  colour), keeping the plate colours. The plate rules lived in `docs/08-frontend.md`, not an ADR,
  so this supersedes no number; it says what it replaces.
- **0034 — Space belongs to the parent, and only the kit styles.** The space rule, the three
  layers, the style test. Rejected: margin props, spacer parts, a style prop for screens.
- **0035 — Design assets are SVG files compiled to path data.** Rejected: an SVG transformer, an
  icon font, loading SVGs at run time.
- **0017 is amended**: the `/kit` route and the source tests join the ways the UI is verified. No
  tier changes.

**Docs**, edited as each phase lands, so no doc describes the app as it no longer is:

- `docs/design/README.md` becomes the living description of the design, with the kit catalogue
  (each part, its props, where it is used) once the kit exists.
- A new playbook, `change-the-design.md` in `docs/playbooks/`: add an icon (draw the SVG, give it a
  meaning in the manifest, run the script); add or change an area; change a token; add a kit part
  (on `/kit` first, then the design-kit mock); draw a new screen (a mock in the mocks' world, then
  the screen out of kit parts). Its row goes in `CLAUDE.md`'s playbook table.
- `docs/08-frontend.md`: "The look" (lines 725-767) is replaced by a link to the design and its ADR;
  the primitive table becomes the kit's; the "as built" screens lose what they say about colour and
  mark, and gain the area and body map where they show it. The rest of the doc (thinness, layout,
  the installed app) stands.
- `docs/playbooks/add-screen.md`: step 3 builds out of the kit and its mock; a new step adds the
  screen to the gallery.
- `docs/10-testing.md`: the style test, the asset tests, `/kit`, and the gallery's before and
  after.
- `docs/03-domain-model.md` and `GLOSSARY.md`: Area, and the body map's loads, as derived terms.
- `CLAUDE.md`: the design and the playbook in the documentation map, and a new invariant, agreed
  with the owner: only the kit styles, space belongs to the parent, and colour keeps one meaning each,
  held by `test/ui-style.test.ts`. It lands with the test, in phase 4.
- `docs/dependencies.md`: the `react-native-svg` row.

## Delivery

All of it is one branch, `design/refresh`, merged into `main` once, at the end, by the owner. The
live app does not change until then, and the whole redesign is one merge to revert.

- **The gate runs at every step.** Each step is a commit, and no commit is made with `bun run check`
  red. `bun run e2e` runs at the end of each phase, in the foreground, and at any step that touches
  a driver.
- **Each phase ends with a review**: the gallery read against the mocks (phone and desktop),
  `/code-review` of the phase's commits, and the fixes as their own commits. The next phase builds
  on a reviewed one.
- **`main` is merged into the branch** at the start of each phase, so the drift never grows past a
  phase; the merge is tested like a step.
- **The phone check waits for an instance.** The dock's insets are only real in the installed app,
  and the live instance deploys from `main`. So the shell phase is checked installed from any
  instance the owner can deploy the branch to; failing that, it is the first check after the merge,
  and the merge is what gets reverted if it fails.

| # | Phase | Changes | Proven by |
| --- | --- | --- | --- |
| 0 | The kit and this plan | `apps/app/assets/design/`, `docs/design/`, this plan | `bun run check` (format, doc links, knip) |
| D | Desktop design | Desktop boards on the canvas at 1280 and 768, approved by the owner, then `docs/design/mocks/desktop/` (done, 2026-12-12: 29 boards) | The owner's approval; the boards use only kit parts |
| 1 | Areas in the contract | `AREA_OF_MUSCLE`, `areaOf`, `muscleSets`, `areaMix`, `mixLegend`, `bodyLoads`; ADR-0033 (done, 2026-12-12) | T1 |
| 2 | The data | `LoggedExercise.area`, `muscleSets`, `Today.week`, `NextDay` entries, history `personalBest`, the review's full muscle list (done, 2026-12-12; reviewed, and the fixes in their own commit) | T2; `membership-lost`; `bun run perf` with each new guard watched failing; `docs/07-mcp.md` if a tool's output grows |
| 3 | Assets and `/kit` | The script, generated modules and their tests; `Icon` on the new set; `AreaTile`, `AreaMix`, `BodyMap`; the `/kit` route; gallery `--out` and `--before`, and the baseline from `main`; ADR-0035 (done, 2026-12-12: the baseline was taken on this branch before any screen changed, the same screens as `main` with the API's added fields; the body map compiled to about ten paths, 53 ms for 25 small maps on the simulator against 465; reviewed, and the fixes in their own commit) | Asset tests; `shot /kit` against the kit mock; body map timed on the simulator; journeys untouched |
| 4 | Tokens and kit parts | The folder move (alone, first); tokens to the kit's values; `Row`, `List`, `Button`, `IconButton`, `Segmented`, `Chip`, `Input`, `Card`, `Sheet`, `Section`, `Meta`, `ConfirmButton`; the four gaps; `test/ui-style.test.ts`; ADR-0034. The meta formatters return pieces in the phase that redraws the screen showing them (moved there from here: each one changes the drivers that read its screen, which then change once). Kept on purpose: `Button size="large"`, the 56 a set is logged with; `IconButton size="small"` for the pin, the transfer and the notes' edit, until their screens move them to a menu; screens take `List` in their own phase, `ruled` rows until then; `Select`'s open list stays its own, bordered (done, 2026-12-12) | Every screen restyled at once with no change to `journeys.e2e.ts`; gallery against the baseline |
| 5 | The shell | Dock and start button, `TopHeader` and `PushedHeader`, Settings in Today's header, the sidebar as designed in D, the return bar gone on a phone, sheets (done, 2026-12-12, but for the phone: the return bar is gone everywhere, the start button resuming from the dock or the sidebar; the dock sits under the page, not over a fade, so nothing scrolls beneath it; Settings' own screens moved to `src/lib/device-settings.tsx` to keep its imports in bounds; a journey drives the start button on both layouts; `offered()` lists the tabs and `resume()` presses the start button. One journey asks something new: leaving a plan on a phone now goes through its Back, so the rename journey opens the plan again from the list where it returned to it on the tab. A pushed screen on a phone keeps the home indicator's inset, which the tab bar used to take. The sidebar hides on the session running only, as the finished-session mock draws it. The installed iPhone waits for a deploy of the branch) | `nav.ts`; desktop gallery against the desktop mocks; installed on the iPhone, opened twice |
| 6 | Train | today, today-running, session, session-menu, how-to, finished (done, 2026-12-12, but for the phone: the session's block bleeds on a phone and scrolls with the page, its header in it, where the old header was pinned above the scroll; Log, 48 like every control, shows what it logs at its far end; a set reads as the app has always said it, `5 × 107.5 kg`, where the mocks write `107.5 kg × 5`, so the journeys and the agent keep one order; the set just logged names its exercise, `Set 2 of Bench Press logged`, as it may not be the one in focus. The words moved, so the journeys did: `Set 2` for `set 2`, a set's pieces read apart (`8 × 60 kg \| 1 in reserve`, the driver's `loggedRows`), the target line as a sentence (`, held for effort`). Two columns stand side by side from 1024, one under the other below it, as the 768 mocks draw it (`useSideBySide`); the gallery shoots 768 with `--layout narrow`, and now also a bodyweight logger, a superset and a session without a plan. Reviewed, and the fixes in their own commits; the owner agreed to the block scrolling, the order a set is said in, the line naming its exercise and the journeys' new words) | Session journeys; gallery against the six mocks |
| 7 | Plan | workouts (and scope, empty), workout (menu, shared, new, refused), entry (manual, read), add-to-day (and search) (done, 2026-12-12, but for the phone: `WorkoutSummary` gained `muscleSets`, what each plan works, for its card — the list's budget 4 queries, the whole plan's still 10; pinning and transferring a plan moved to its menu, a `Sheet` on a desktop too where the mock anchors it; a day is a card, an entry a row with its area's tile, the sets on one line and the rule and next target on the next; a set's runs are said with a comma, `3 sets, 8 × 60 kg`, `1 set 6 × 90 kg, 2 sets 8 × 80 kg`; a number's unit sits in its box; `ExerciseRow` leads with the area tile and ends on the body map, so the library's list took it early; the picker is a page on a desktop, titled for its day, where the mock draws a dialog over the plan; a new plan opens with no day, where the mock draws Day 1 — both kept by the owner, who counts the desktop second to the phone; the rules keep the contract's order. The journeys read an entry's row a line at a time (`3 sets, 8 × 60 kg \| Double 8–12, +2.5 kg \| next 10 × 60 kg`), the pin through the menu (`owner()` in place of the one line), and a library row's owner by its id; the gallery added the scope, the searched picker, the menu, a plan read and a plan just made. Reviewed, and the fixes in their own commits; the owner agreed to the journeys' new words) | Plan journeys; gallery against thirteen mocks |
| 8 | Exercises and progress | exercises, exercise, exercise-edit, progress (done, 2026-12-13, but for the phone: an exercise still opens in a sheet over the library on a phone (#29), the sheet in the floor's colour so its cards stand on it as on the mock's page; its head is the area's tile beside its area, tracking, group and pin, then Edit, Pin and Transfer as buttons (`ExerciseHead`, `OwnershipLine` gone); its history a card, each session its working sets in one line, the day under them (the owner then asked for the warm-ups back: phase 9 says them a run at a time); New exercise moved to the list's header; the form's muscles a card — the body lit as they are chosen, the area shown as, the total, a row a muscle with its minus — but chosen by name, not by tapping the body as the mock says; the form stays one column on a desktop; Progress's review cards, the days, bodyweight and notes beside them on a desktop, the review's new shape restyling the athlete's page early; a weigh-in a row with the minus asked twice; the filters inset as a `Choice`; the meter, the trend and the video player moved into the kit's folders, and the exceptions waiting on this phase went. The journeys read a weigh-in a line at a time, the stall without the word Stalled, the load total as its number, and no longer that the head's pin and transfer share one quiet line. Reviewed, and the fixes in their own commits) | Library and progress journeys; four mocks |
| 9 | Athletes | athletes, athlete, athlete-session, athlete-exercise (done, 2026-12-13, but for the phone: the athletes rows on a card, each led by their initial (`Avatar`, out of the sidebar) with their handle and groups under their name, a chevron on a phone, raised beside its pane on a desktop; under an athlete's name their handle, groups and age as pieces with their glyphs; the session they are in a card with what it worked lit; the review headed Progress, one column in the desktop pane (`Columns` `stacked`), where the mock rules its sections — the pane's cards read flat on its surface; the pane keeps the phone's order, Equipment, Notes, History, where the desktop mock puts History first; an athlete's exercise opens on what it is and whose (`ExerciseIdentity`, out of `ExerciseHead`); a session of theirs says whose and which day under its name. The owner asked for an exercise's history to keep its warm-ups, so each session's sets are said a run at a time, `5 × 40 kg, 5 × 60 kg, 5, 5, 4 × 105 kg` — Last time beside the logger too. The journey reads the line under an athlete's name a piece at a time; the gallery added a coach reading the session their athlete is in. Reviewed, and the fixes in their own commit) | Coaching journeys; four mocks |
| 10 | Settings and signing in | settings, equipment, groups, group, tokens, connect, server, login, register (done, 2026-12-13, but for the phone: Settings cards by what they are about — you, what you train with and who with, your AI, the server — each setting set where it reads (`Setting`, its glyph's place kept without one; Weights has a glyph of its own, `weight-unit`, drawn into the set where the mock borrowed bodyweight's scale) and each screen of its own a row with its glyph and what it holds at its end; a setting this device or account is not offered left out of its card; equipment a card a group, its weights three columns under one heading, an empty heaviest saying No cap, the shortcuts led by a plus; groups and members rows led by their initial (`Avatar`, now someone or a group), the role at the end (`GROUP_ROLE_LABELS`, the contract's one addition), a member removed with the minus and a token revoked at its row's end, each asked twice there and busy until the server answers (`RemoveButton`'s `title`), where a full-width button stood under each — the minus's second tap says Remove where the mock says Tap again to remove; what is pasted elsewhere in Menlo (`code`), the numeral face having drawn a command's `--` as a dash; signing in and registering with their second way outlined and the server under Sign in. One column on a desktop, where the mocks set a setting's control beside it and lay groups and equipment in two; the server screen's field keeps no glyph in it, as the mock draws, for want of a field that takes one. The journeys read a role as it shows, `Editor`, the groups by their names' own ids, and the equipment count at its row's end; the gallery's login frame no longer shows /kit, and it adds registering and a group Sam manages. Reviewed, and the fixes in their own commit) | Settings and auth journeys; nine mocks |
| 11 | Finish | Dead parts, tokens and drivers removed (knip finds them); `docs/08-frontend.md`, the playbook, `CLAUDE.md`, the glossary; the native smoke test (done, 2026-12-13, but for the phone: `ListRow` went, its last list on `Row`, and with it `Row`'s `ruled` and `IconButton`'s `small`, which knip cannot see; no token was left unread; Weights got a glyph of its own, `weight-unit`, drawn into the set; "The look" points to the design, the playbook `change-the-design.md` is written and in `CLAUDE.md`'s map with the design, `add-screen.md` builds out of the kit and adds the gallery's states, the domain model names the body map's loads; `/kit` draws the training screens' parts it lacked, and nothing on screen is joined with " · " — a set and a rest read only take a comma, a note's byline is pieces; the gallery adds plans empty, the refused plan being the new plan's frame. The native smoke test gains the dock, and waits, as agreed, for the owner's pass on the phone after the merge. Reviewed with the whole series, and the fixes in their own commits) | The whole gate; a last gallery; a last `/code-review` of the series |

Phases 1 and 2 change nothing anyone sees, and can be reviewed as plain contract and API work.
Phase 4 is the largest single change to the look, and the one where "the journeys did not move" is
the strongest evidence. From phase 6 on, each phase is a row of the canvas.

## Per screen

What each screen phase must keep, beyond what its mock shows. The screen is not done until each line
is drawn with kit parts and seen in the gallery.

**Train (6)**

- Today: the empty and nothing-next states, Start's busy and error, history paging, "Log without a
  plan", a session in progress started on another device, desktop two columns.
- Session: "+ set"; sets waiting for a signal and "Keep cedo open"; supersets in the day; "Added
  today"; the unavailable, done and ad-hoc logger; the plan no longer reachable; weight assistance
  for bodyweight movements; typing a number into a stepper; the rest's error; the block's colour
  when no exercise is in focus (neutral surface).
- How to: empty sections dropped; the inline video.
- Finished: the coach's history links and notes; "Tap a set to fix it"; delete's busy and error.

**Plan (7)**

- Workouts: "Show more workouts", clear filters, the create error.
- Workout: renaming the workout and each day in place; "Shared with you as a reader"; the groups
  read failing; the entry as a pane on a wide screen; Start's error.
- Entry: the single-day case; "Your next session restarts from the plan"; the reader's help.
- Add to day: no match, show more, keyboard focus on open; the picker serves both the plan and the
  session.

**Exercises and progress (8)**

- Exercises: Pinned, clear filters, the equipment prompt, empty and no-match, the Equipment filter
  hidden until equipment is described, the desktop pane and its chosen row.
- Exercise: Duplicate into my group, the two-step transfer and delete, "Stalled" on the trend,
  missing equipment, the inline video, the pin and transfer errors, an exercise with nothing written.
- Exercise edit: field errors, a new exercise's empty form, a total that is not 100.
- Progress: "Not trained", the states for too few sessions, nothing stalled, no working sets, no
  weigh-ins, nothing noted; rewording a note; the two-step removes; the weigh-in's unit input.

**Athletes (9)**

- Not shared with you; no history; the in-progress session; an exercise the coach cannot see; the
  desktop pane.

**Settings and signing in (10)**

- The version notice; each setting's error; the rest alert's refusal and the alarm option on iOS;
  the web, which has no server row and no rest alert; sign-up for a curator only; revoke failing;
  every refusal the server address can get; closed sign-up on login and register; the 400 px column
  on a wide screen.
