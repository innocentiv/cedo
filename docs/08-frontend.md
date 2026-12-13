# Frontend

Expo SDK 58 / React Native 0.88 / React 19.3, with `expo-router`. Web-mobile-first, plus a tablet
two-pane layout. It depends on **`@cedo/contract` and nothing else** from this repo.

## The thinness rule

This is the rule the whole frontend is organised around, and the reason the test suite can be as
small as it is.

> A screen **may**: call the hooks in `src/api/queries.ts`, `src/api/session-queries.ts`,
> `src/api/athlete-queries.ts`, `src/api/equipment-queries.ts` and `src/api/target-queries.ts` (never
> `api.*` or `fetch` directly),
> render UI primitives, hold form state, and call pure helpers from `@cedo/contract`
> (`formatEffort`, `formatWeight`, `formatPrescription`, `workingSetsDone`, `planInputFrom`).
>
> A screen **may not**: perform unit arithmetic, sum muscle loads, decide progressions, hand-format
> measurements, or branch on domain rules. If a screen needs a rule, the rule belongs in the
> contract, where it is unit-tested with no DOM.
>
> No raw `<View>`, `<Text>` or `StyleSheet` in a screen file. No literal colour or pixel value
> anywhere outside `src/ui/tokens.ts` — but in Swift, which cannot read it: `modules/` and
> `targets/` name the token a colour copies, and size what iOS alone draws.

Every behaviour is proven on the backend (`docs/10-testing.md`). If a screen grows logic worth
testing, that is the signal it belongs somewhere else.

A screen that would join several reads to decide one thing asks for the answer instead. The live
session screen joined the session, its workout and its progression, and took a plan it failed to
FETCH for one out of reach — offering the logger of a session without a plan, whose next set went
into the wrong series. `GET /sessions/:id` now answers with the plan as the reader can reach it
(`SessionPlan`), each entry's done count included, and the screen renders that.

## The dependency boundary

`apps/app` must never import from `apps/api` — not even a type. This is enforced, not merely
agreed: `apps/app/.oxlintrc.json` sets `no-restricted-imports` on `@cedo/api` and on any relative
path that climbs into it, so a violation fails `bun run lint`.

The rule holds for test helpers too. The end-to-end harness needs a running API, and it starts one
as a **subprocess** rather than importing `createApp`. The two halves meet over HTTP exactly as they
do in production. See `docs/01-architecture.md`.

## Layout

```
index.ts                     the entry: what Hermes lacks first, then Expo Router's (#77)
app/_layout.tsx              ErrorBoundary > SafeAreaProvider > QueryClient > AuthProvider > Slot
app/index.tsx                the only cold-start redirect
app/(auth)/_layout.tsx       bounces a signed-in visitor out
app/(auth)/login.tsx  register.tsx  server.tsx (native: which server, first)
app/(app)/_layout.tsx        the signed-in shell: the dock on a phone, the sidebar on a tablet
app/kit.tsx                  the design kit, drawn by the app's own parts; linked from nowhere

app/(app)/today/            index · session/[id]        the live logging screen
app/(app)/workouts/         index · [id]/index · [id]/edit
app/(app)/exercises/        index · new · [id]/index · [id]/edit
app/(app)/athletes/         index · [id]/index · [id]/sessions/[session] · [id]/exercises/[exercise]
app/(app)/settings/         index · groups/index · groups/[id]/index · tokens · connect

src/ui/                      the entire visual vocabulary: tokens.ts, type-scale.ts, text.tsx, meta.tsx, prose.tsx,
                             folded.tsx, fonts.ts, use-layout.ts and the barrel, index.ts; the rest
                             grouped by what it is, so a new part has one obvious home:
src/ui/art/                  the design's art, compiled from assets/design/ (*.generated.ts), and
                             what draws it: art.tsx, icon.tsx, area-tile.tsx, area-mix.tsx,
                             body-map.tsx, muscle-bars.tsx, muscle-shares.tsx, mark.tsx,
                             week-day.tsx, brand.tsx, thumbnail.tsx, meter.tsx (how much against the
                             most), progress-trend.tsx (an exercise's bars), avatar.tsx
src/ui/layout/               screen, header, stack, columns, card, well, area-block, section, sheet, the shell (shell, dock,
                             sidebar), and the states
                             that are not content: loaded, feedback, error-boundary
src/ui/controls/             button, nav-button, confirm- and remove-button, chips, choice,
                             input, number-input, use-focus, growing- and
                             dimension-input, done-bar, stepper, timer-button, filters,
                             video-player
src/ui/rows/                 row (Row and List), and the rows built on it: exercise-row, options,
                             muscle-load-row; set-row (a finished session's set), stats; setting
                             (a setting in a card of them)
src/ui/session/ plan/        the parts of one area of the app, composed of the above, styling nothing
  library/                   of their own: the logger, the entry editor, the pickers
src/api/                     transport.ts, client.ts, http.ts, errors.ts, query-client.ts, queries.ts,
                             session-queries.ts (a session's writes and its offline queue),
                             athlete-queries.ts (a coach's reads of an athlete's training),
                             equipment-queries.ts (what you, or an athlete, train with),
                             target-queries.ts (your own targets on a plan, and Change),
                             retry.ts and pending.ts (+ their unit tests), device-state.ts
                             (the network and the app's focus, on native)
src/auth/                    session.ts and server.ts (+ their unit tests), auth-provider.tsx,
                             token-storage.ts (the keychain: the sign-in, the server, how a rest's
                             end is told)
src/pwa/                     shell-cache.ts (+ its unit test), service-worker.ts, register.ts
src/lib/                     use-submit.ts, plan-draft.ts and plan-sync.ts (+ its unit test), forms,
                             pickers, placement.tsx, duplicate-into-my-group.tsx, and each
                             screen's parts: the workout's (its menu, workout-menu.tsx; where an
                             entry opens, entry-place.tsx), Today's, Progress's, a workout's
                             outline, an exercise's (exercise-detail.tsx, exercise-about.tsx,
                             exercise-media.tsx), the shell's (shell-start.tsx: what the start
                             button does; shell-place.ts: where the dock and the sidebar show;
                             sidebar.tsx: its head and foot), Settings' sections: the account's
                             (account-settings.tsx) and the device's (device-settings.tsx), an
                             athlete's, read by their coach (athlete.tsx); chime.ts and
                             chime-tone.ts (+ its unit test: the rest's end's sound),
                             rest-alert-kind.ts and rest-alert.ts (+ their
                             unit tests: how the phone tells a rest's end, and what it has set
                             to) and rest-alert-device.ts (passing each call on to iOS),
                             observed.ts (a value React subscribes to),
                             hermes-builtins.ts (+ its unit test)
modules/rest-alert/          the app's own native module: a rest's countdown, and its alarm
targets/rest-countdown/      the widget extension drawing a rest's countdown on the Lock Screen
scripts/design-assets.ts     compiles assets/design/ to src/ui/art/*.generated.ts (+ its test:
                             fresh, and complete against the contract) — ADR-0035
scripts/chime-wav.ts         renders assets/chime.wav, the native chime, and rest-alarm.wav, the
                             alarm's, from chime-tone.ts
e2e/                         harness.ts, server.ts, shot.ts, routes.e2e.ts, journeys.e2e.ts,
                             harness.e2e.ts (the harness's own tests), journeys.test.ts (the rules
                             journeys obey), screens/ (one driver per screen; test ids live here)
```

Each tab directory has its own `_layout.tsx` holding a `Stack`, so pushing a detail screen keeps the
tab's history and the back gesture. A route that is **not** a `TabTrigger` in `app/(app)/_layout.tsx` is
unreachable under the headless tabs navigator — which is why live logging sits under `today/` rather
than at a top-level `log/`.

### One navigator, two arrangements

The shell uses the headless `Tabs` from `expo-router/ui`, so the chrome is ours: the same triggers
render as the dock under 768px and a left sidebar above it (`ShellFrame`, `Dock`, `Sidebar`).
The dock is on a tab's top screen only (`docked`, `src/lib/shell-place.ts`): a pushed screen has
its Back instead, as the design has it. The sidebar is everywhere but the session running (`ownsTheApp`). Settings is a
trigger never drawn (`Unshown`), reached from Today's header on a phone and from the sidebar's
foot above it. The start button beside the tabs — the dock's yellow square, the sidebar's
wide band — says what it would do from Today's read (`useShellStart`): resume the session in
progress, its clock running, or start the next day, or choose a workout. Swapping between two
different navigators on a width change would remount every screen and throw away scroll position and
half-typed input mid-resize.

Two constraints found by building it:

- **`TabList` must be a DIRECT child of `Tabs`.** The navigator discovers its routes by walking its
  own children for one. A wrapper `View` in between produces "Couldn't find any screens for the
  navigator" — so `Tabs` is itself the flex container.
- **`TabList` renders a row by default**, so the sidebar states `flexDirection: 'column'`
  explicitly. Without it the items laid out side by side and clipped at 220px. The screenshot
  caught this; a passing test did not.

## The UI vocabulary

A screen imports from `src/ui/index.ts` and from nothing else that renders. The primitives it draws
on:

| Primitive | For |
| --- | --- |
| `Screen` | the outermost element of every route: safe area, background, padding, optional footer. Under a status bar its title sits just below it; nothing scrolls under the clock, where iOS 26+ blurs the page (#61) |
| `Stack` | every layout. There is no other container. Its `gap` is one of four — `tight`, `label`, `group`, `section` — and a part inside it has no margin of its own (ADR-0034) |
| `Text` | all text. Variants `title` / `titleCompact` / `heading` / `rowTitle` / `body` / `label` / `fieldLabel` / `meta` / `caption` / `mono` / `button`; `code`, something to copy exactly — a token, an address, a client's configuration — in Menlo, where the numeral face ran `--` into a dash; `tab` and `sideTab`, a tab's word in the dock and the sidebar; `clock`, a running session's on the start button; `initial`, in the account's circle; and `wordmark` — the product's name, under its mark |
| `Button`, `NavButton` | actions, and actions that navigate — in the app, or out of it to an absolute URL. `kind` is `primary` (the one thing a screen is for: yellow), `secondary` (a line round it), `destructive` (the same, in red) or `ghost` (words alone); `size` is `compact` or `regular` — Log is 48 like every control (ADR-0033); `value` puts numerals at its far end |
| `TopHeader`, `PushedHeader` | a screen's head, drawn by `Screen` from its `title`, `action` and `onBack`: a tab's top screen has its title large and its buttons at the right, no back; a screen pushed onto it has Back and its title smaller |
| `ShellFrame`, `Dock`, `DockTab`, `Sidebar`, `SideTab`, `Unshown`, `StartButton` | the shell — used only by `app/(app)/_layout.tsx` and the sidebar's head and foot |
| `ConfirmButton` | every action that cannot be taken back — delete, leave — and every transfer to another group, which others feel at once. Asked twice, in the app's own UI, never a browser dialog; a refusal shows beside it. Removing a set from a session in progress is not one: it is logged again in a tap; one at a row's end — revoking a token, removing a member — is a `RemoveButton` |
| `ProgressTrend` | an exercise's progress: a bar per session from the contract's `trendOf` — the estimated max of a weight lift, the top set otherwise — and the server's stall as a badge, the latest bar in chalk; drawn on the history's card |
| `Field`, `Input`, `NumberInput`, `DimensionInput`, `CompactField` | forms. `NumberInput` is a count; a measured quantity is a `DimensionInput`. `Input`'s `look` sets a name edited where it reads — a workout's title, a day's heading — with no box. `multiline` grows with its text to twelve lines, then scrolls; `wraps` is one line that wraps, for a cue, and takes no newline (`GrowingInput`, #51). A `DimensionInput`'s `label` is `null` where a column's heading says it: an item's weights under From, Step and To; its `placeholder` says what empty means, "No cap", and `said` names it aloud, "Dumbbells, from kg" |
| `Folded` | long text kept to its first lines, measured as laid out, with Show all only when something is hidden (#51) |
| `Prose`, `InlineProse` | long text drawn as the contract's `prose` reads it — bold, italic, headings, lists, tables, links; anything else as written, and nothing runs (ADR-0028). `InlineProse` is one line — a cue — with bold, italic and links only |
| `Row`, `List`, `Meta` | the one row every list uses: a lead — a tile, never text — a title, its meta, a trail, and a chevron when it opens another screen or a check when it is chosen; `current` raises the one open beside its list; `box` boxes one on its own — a step of the session's day, ringed in chalk while in focus, or a set logged, lined. `List` draws the rules between rows — `spaced` when each is a group of its own, what needs attention by kind; `Meta` is a line of separate pieces, never joined with " · " |
| `Setting` | a setting in a card of them, on Settings: its glyph — its place kept without one, so every name in the card keeps one edge — its name and what it does, a value read at its end (the server's version), and what sets it under its name: a choice, a field |
| `Card`, `ListRow` | a surface on the floor — `title` heads it (with an `aside` at its end, a `hint` under it); `list` when it holds a `List`, its rows edge to edge; `ListRow` is a `Row` ruled under, for the lists each screen's phase of the redesign has not yet moved to `List` |
| `Section` | a part of a screen: its heading, a muted line under it, an action at the heading's end |
| `Choice` | one choice among alternatives, as `Segmented` or `Select` by what its options need — the screen never decides which |
| `Segmented` | one choice whose options all fit one line — a few short ones, or many tiny ones: the progression rule, a superset's letter or none, a day of five, reps in reserve. One bar, its segments inset in it, the chosen one a chalk pill with ink on it (`SEGMENTED`) |
| `Select` | one choice whose options do not fit one line: a vertical list, one row selected, as a native select — the day an entry moves to, once a plan has more days than a line holds. Which of the two a choice gets is decided by its options, not by the screen |
| `FilterRow`, `FilterSheet`, `FilterTrigger` | how a list is narrowed (#52): every filter one trigger — a glyph for what it narrows, its value cut short to fit — a segment of one bar as wide as the list, each as wide as what it says and a share of the rest, inset in the bar as a `Choice`'s segments are, chalk with ink while it narrows the list, with Clear filters — small words under the bar's end, no outline — putting them all back, so the bar keeps its width as a filter is set. `FilterSheet` is a filter whole: its trigger, and the sheet of its own it opens, closed by choosing |
| `OptionRow`, `OptionGrid`, `OptionSection` | a filter's sheet: a few choices one per line, each with a word if it needs one (`OptionRow`); many in cells of one width, so many to a line (`OptionGrid`); a headed part of either (`OptionSection`) |
| `Chip` | one choice of a set, on or off, any number on — multi-select only: what the muscle and equipment pickers and the equipment checklist are built of. A chip looks like one of many that can be on, so one choice among alternatives is never chips. Without `onPress`, a tag read, not chosen: what an exercise needs; an `icon` before the label of one that adds, a shortcut's plus |
| `Empty`, `Spinner`, `ErrorNotice`, `FormError` | the four states that are not "content"; `Empty` `card`, a heading and its detail on a card: no plan yet |
| `Loaded` | failed / not-yet / here, around any query. A screen never writes that ternary |
| `ErrorBoundary` | the last line of defence |
| `ExerciseRow`, `MuscleFilter` | an exercise in a list — its area's tile, name, main muscles, the small body map — and narrowing a list to one muscle, chosen from a grid by region |
| `VideoPlayer` | an exercise's video, played in place once tapped, never fetched before: its picture with a play mark, or — `look="button"`, how to do it mid-set — Watch the video in a well, no picture fetched |
| `SidebarName`, `SidebarAccount` | a desktop sidebar's head — the mark and the product's name — and foot — who is signed in, their initial in a circle |
| `BrandMark`, `BrandHeading`, `FrontDoor` | the mark (#61) — a yellow plate opened into a c by a wedge of shadow; a title with the mark beside it, centred on its capitals — the sidebar's head; the way in — signing in, registering — the mark large, the name, a line of what cedo is, the form beneath in one narrow column |
| `Meter` | how much against the most — a muscle's sets — chalk, or red where it declined |
| `RemoveButton` | removing a day or an entry from a plan edited in place, a weigh-in, a group's member: the minus, asked twice — or, given a `title`, a small button of its own at a row's end, asked twice there: a token's Revoke |
| `Sheet` | something looked at without leaving where you are — a session's menu, how to do an exercise. From the bottom on a phone, in the middle on a desktop; `floor` when it holds cards as a page does — an exercise over the library (not drawn on `/kit`: a sheet is over a screen, not in one) |
| `Icon`, `IconButton`, `ICON_NAMES` | a secondary action as a glyph alone — back, menu, close, undo, how to, pin, transfer — named aloud by its label; each glyph one meaning, the one `assets/design/icons/manifest.json` gives it, never borrowed for another (docs/design/README.md); boxed — 44 square, a line round it, the glyph in chalk, or red for `tone="danger"` — or `small`, borderless, beside a line of text, its touch area still a full control; `busy`, inert, while what it did is in flight |
| `Screen` `onBack`, `action` | `onBack` makes a screen pushed onto its tab: `PushedHeader`, Back beside a smaller title — it has no dock on a phone, and an installed app no browser Back. Without it, a tab's top screen: `TopHeader`. `action` is the header's own buttons at its right — Today's Settings on a phone. A screen with no dock under it keeps the home indicator's inset clear (`useBottomInset`) |
| `Screen` `ownHeading` | a heading of the screen's own in place of its title and Back — a workout's name, edited where it is read — laid out where a title is: pinned over both columns on a desktop |
| `Screen` `columns` | a screen whose whole body is two columns — `{ main, side, narrow? }`, or `{ main, pane, narrow?, chosen? }`: on a desktop side by side under the title, each its own scroll, so a pane stays beside whatever the other is scrolled to (#50); on a phone the main then the side in one scroll, but never a pane — a phone opens what it holds elsewhere, a screen of its own or a sheet, so a screen does not branch on the layout to leave it out. Either `null`: the main alone. `chosen` is what the pane shows when it is one thing chosen — another opens at the pane's top. `children` still render: the sheets the screen opens |
| `Columns` | two columns that are a part of a page, not the whole of it — a review, with more above and below it: one column on a phone, side by side on a desktop, both in the page's one scroll. The side the narrow one, or the main when it is a list leading to the side; `stacked`, one column whatever the width — an athlete's review, in the pane already beside the athletes. A screen whose body is the two columns uses `Screen` `columns` instead |
| `Thumbnail` | a picture of a movement: a video's thumbnail, an uploaded image |
| `Avatar` | someone, or a group, before their name: its initial in a disc — who is signed in, an athlete in a list, a group and its members |
| `AreaTile` | an exercise's identity: its body area's glyph in ink on the area's colour, sized for where it is drawn — `page`, `card`, `row`, `chip` (ADR-0033) |
| `AreaMix`, `AreaLegend` | what a day or a plan trains, by body area: a bar of the contract's `areaMix`, and its legend of dots, names and shares |
| `AreaBlock` | the session's block: its header and the exercise in focus on the area's colour, in ink — the card's neutral ground when nothing is in focus. On a phone it bleeds to the edges and scrolls with the page |
| `Mark`, `WeekDay` | a set's mark — to do, next, done, a best, waiting — and a day of the week's strip |
| `TimerButton` | the rest after a set: outlined, its glyph, the clock, +30 s at the far end, a chalk bar of what is still to run |
| `Well` | something read inside a card or a sheet, sunk in the floor's colour: a workout's notes in the session's menu, a cue |
| `Stats`, `MuscleBars`, `MuscleShares` | what something came to, side by side and ruled; the muscles most worked, a bar each; what an exercise works, the body beside each muscle's share — or, `bars`, over each muscle and its bar, on the exercise's page |
| `SetRow` | a set of a finished session: which it was, the effort large, its reserve, a best's trophy; ringed while open to be fixed |
| `BodyMap` | the body, front and back, each muscle lit in chalk by its share of the work (`bodyLoads`) — `hero`, `card`, `row`; never in an area's colour |
| `color`, `space`, `radius`, `type`, `font`, `CONTENT_MAX_WIDTH`, `WIDE_CONTENT_MAX_WIDTH`, `CONTROL_HEIGHT`, `ROW_HEIGHT`, `ICON_SIZE` | the only source of visual values |
| `useAppFonts()` | the bundled faces `font` names, loaded beside the app at its root — never waited for |
| `useLayout()`, `TABLET_MIN_WIDTH` | the only layout branch: `'phone' | 'tablet'`, and where it switches. Inside the kit, `useSideBySide()` (`SIDE_BY_SIDE_MIN_WIDTH`, 1024) says whether two columns have room beside the sidebar: from 768 to 1024 a screen's side stands under its main, as the 768 mocks draw it, while a pane stays beside its list |

`src/ui/index.ts` exports only what some screen imports, and `bun run deadcode` fails on a name in it
no screen does. A primitive above that no screen uses is not in the barrel:
- `OptionGrid`, `CompactField`, `BrandHeading` and every token are imported inside `src/ui/` from
  their own files.
- `Segmented` and `Select` are drawn only by the `Choice` in their own file, so a screen asks for a
  `Choice`.
- `FilterTrigger` is drawn only by `FilterSheet`, and `BrandMark` only beside `BrandHeading` and
  `FrontDoor`, each in its own file.

Each one joins the barrel, exported from its file again, when a screen first needs it.

Composites are here rather than in a screen, because each is used from more than one place or
would otherwise be copied: `MusclePicker` (on a card: the body lit as muscles are chosen, the area it
will be shown as, the total, a `MuscleLoadRow` a chosen muscle — its name, its load in percent, the
minus taking it off — then every muscle by name), `EquipmentPicker` (what an exercise needs, by group,
or nothing — none chosen is undescribed, #33), `EntryEditor` (one plan entry's fields, opened from its
line in a workout's outline, #26), and the
workout's (#24) — `FocusHeading` and `SetMarks` (the exercise in focus, atop the session's `AreaBlock`
in its area's colour), `FocusLogger` (the next set's `Stepper`s side by side, the reserve asked
before it, and one Log button saying what it logs), `AfterSet` (in Log's place once a set is logged,
#63: Undo, the rest's countdown — an outlined `TimerButton`, its chalk bar what is still to run —
and Skip, "Tell me when rest is over" while nothing tells the
phone a rest's end, #39, and `LastSet` under them — the set just logged, a best, its reserve as
said), `UpNext` (the day, a box per entry);
and Today's (#25) — `WeekStrip`, a week's days as the contract's
`weekStrip` gives them. They are still presentational — the rules they render (loads
summing to 100, which inputs a tracking mode implies, what a progression rule contains, which set
is next, where the focus goes, whose rest runs, what a set is called) all live in `@cedo/contract`:
`session-flow.ts` and `set-marks.ts` for the workout, and `workout-view.ts` for what its screen
shows of them — the focus, the set just logged and its rest, "+ set", the rows marked — from the sets and what the
athlete chose, which `workout-choices.ts` changes; `just-logged.ts` for what stands in Log's place
once a set is logged (`justLogged`) — the rest running, Undo beside Log, or Log alone, and what the
set just logged is called and said — with `rest-held.ts` for what the phone holds of that rest, its
+30 s taps, its skip and whether it saw it running (`restHeldAfter`); and `focus-logger.ts` for what
the logger asks of
the focus, an entry or an exercise added alike (`loggerAsks`) — the set it logs, its marks, the lines
beside it, what the set is logged against, and the key it starts again by. One `Focus` component
draws it for both. An unavailable exercise has no mode, so no
inputs: the workout shows what it prescribed and that nothing more can be logged against it, and
a workout's outline gives it a line that says so — what it prescribes, and the bin, which is the
only way the plan saves again.

Smaller parts serve those composites and no screen, so they are not in the list above:
`ReserveSegments` — reps in reserve, none to five, whole, one `Segmented`: the one rating of how hard
a set was that a person reads, holding reps in reserve as the wire carries it — only the contract
converts, to and from the stored column (`rpe.ts`; no half exists to show, ADR-0027) —
used by the logger before a set, the fix of a past set, and the entry editor — a row for all sets,
a row per set (`ReserveRows`), or a Manual line's own. The editor's sections are their own parts:
`RuleField` (the rule, its settings, its sentence, and asking before a switch overwrites a set),
`SetsField` with `set-lines.tsx` (counts, warm-up lines, Plan beside Your next session, Manual's
lines), `NextSession` (the viewer's target and **Change**), and `EntryRead`, an entry a reader
opens. The rest's clock is `useRestClock`
(`src/lib/rest-clock.ts`) — it keeps the time, holds what the phone holds of the rest, and sounds
the chime, and decides none of them — read by `useJustLogged` (`src/lib/just-logged.ts`) in the
focus's column, which attaches what each control does to what `justLogged` decided; it
and the session's clock read `useNow` (`src/lib/use-now.ts`), a clock of its own that ticks once a
second only while it must — so the focus re-renders while a rest runs, not the day beside it.
The tone at the end of a rest is `src/lib/chime.ts`: "Heavy plates", a big steel plate tapped twice
and a higher one left to ring, chosen by ear in #39. The browser makes it on the web — each
overtone a sine fading as `toneGain` in `src/lib/chime-tone.ts` draws it — played through iOS's
silent switch where Safari lets a page say its sound is a short alert (`navigator.audioSession`,
`transient`: it lowers the athlete's music for a moment, where `playback` would stop it), and a
buzz where `navigator.vibrate` exists.
iOS stops an installed app's sound in the background and leaves its audio context `interrupted`,
or `running` and silent; so once the page has been hidden, the first tap anywhere replaces the
context with one started by that tap (#39).
On native (#77) the same chime is `assets/chime.wav`, rendered from the same numbers and
envelope by `scripts/chime-wav.ts`, and played by expo-audio through the silent switch, the music
ducked while it plays; the buzz is a tap of expo-haptics on each tap of the plate. The same file is
a notification's sound when a rest's end is told with the app closed (#39); an alarm repeats
`assets/rest-alarm.wav`, the chime with a pause after it. It is in the web export too, and never
fetched there. `expo-audio`'s
config plugin is told to add no microphone permission and no background audio: the chime plays only
with the app open.

Sets logged without a signal (#9) count as done on the workout — the next set comes up, rest
starts — through `src/api/pending.ts`: app-owned state with no React in it, so unit-tested beside
it, like `retry.ts`. The session and the queue are read once (`useQueuedSends`), and
`setsOfSession` works out everything the workout shows of them: all the sets, which are waiting,
the rows "not sent yet", whether one is held up ("Keep cedo open"), and whether a first send is on
its way. Each set is dated once, when it is logged, beside its idempotency key — so its rest counts
down however often the screen is drawn — and after the latest stored set, so a server clock ahead
of the device cannot send the focus back to a set already done. The server dates it again when it
arrives, so its rest starts again then (#67).

A composite that reads through a query hook is not presentational, so it lives in `src/lib/`
instead: the exercise picker, and `ExerciseHead` — an exercise's head: its area's tile beside its
area, how it is measured, which group it is in and whether it is pinned, then Edit, Pin and
Transfer as buttons, the transfer's choice opening under them; its first part, what the exercise
is (`ExerciseIdentity`), heads an athlete's history of it too, with whose it is in place of the
group. A plan says where it is under its name and
keeps the pin and the transfer in its menu (`PlanMenu`); both take the same choice of groups
(`TransferChoice`). Where it may go is the server's `canTransferInto`, not a rule
of its own; a plan the target group could not read is refused by the server, which says why. And
`DuplicateIntoMyGroup`, which a reader is offered on both detail screens in place of Edit. It makes
a copy in their own group and opens the copy's editor. A refusal is the server's, shown beside the
button.

Editing a plan follows the same split. How sets resize within an entry's total, what a prescription
change applies to, what a new entry prescribes, which rules fit an exercise's tracking mode, and
whether another day or exercise fits are `plan-editing.ts` in the contract, with its tests; the
limits themselves are declared once beside the schema in `workout.ts`, which enforces them — reps
inside a double's range, a range whose `from` is below its `to`, the dimensions a rule moves or
judges shared by every working set (ADR-0026). The editor only wires these to controls. It also
reads `planIssues(draft, visible)` — the schema's own verdict, located by day and exercise, and
first every entry whose exercise it cannot see, which the server would refuse — as the draft is
edited, shows it on the plan's save line, and sends nothing while there is one. The editor prevents what it
models; that line catches what it does not, before the request rather than as a 422. The editor
once clamped warm-ups and working sets to 20 each while the schema allowed 20 in total, which is
the drift this split exists to stop.

**If you need something not on this list, add it here rather than inline in a screen.** The list
being complete is what stops the next session re-inventing `Loaded` under a different name.

Dark only, deliberately: this is used in a gym, usually in poor light. A light theme is a second
token map plus a `useColorScheme()` lookup, and no screen changes.

A measured quantity — a weight, reps, a duration, a distance — is a `DimensionInput`: it takes and
emits **base units**, and everything about how it is typed comes from `DIMENSION_FIELDS` in
`@cedo/contract` — the unit label (`+kg` on a bodyweight movement), whether it takes decimals, the
conversion, and the parse. Which fields a set shows, and in what order, is `fieldsOf(tracking)`.
No screen converts a unit or picks a label: the logger, the plan editor and the progression field
each used to, and disagreed. `NumberInput` is for plain counts — sets, a rep range, a percentage.

On a bodyweight movement the weight field also has an **Added / Assisted** toggle (#19). Assistance,
such as a band or an assisted machine, is negative added weight. A phone's number pad has no minus
key, so the number typed is the size and the toggle is the sign. A stored value carries its own
sign, so an assisted target opens assisted. A field emptied on the way to retyping keeps the last
sign seen. Those rules are the contract's `assistance`, tested there; the input only wires them.
Its unit says only `kg` when assisted — the toggle under it names which — and a bodyweight set asked
for no weight starts at 0 added (`startingEffort`), not an empty field.

A logged set is held as an `Effort` and read and written through each field's `key`; a prescribed
set's prescription through its `targetKey`. A screen therefore names no measurement field itself.
The plan editor patches only the dimension that changed — never a whole `Effort` mapped back onto
the set — because under a rule its patch is applied to every working set, and a whole one would
overwrite what each set asks of its own (its reps in reserve). On a manual entry the patch is the
one set's.

Both share one field, `TypedNumber`. A value is `number | null`, where null means empty — an empty
numeric field is not zero, and zero reps is a meaningful log. While focused the field shows the text
being typed rather than the number it parses to; the contract's parse returns both, and accepts a
comma as the decimal separator. Both are load-bearing: the first version rendered from the number,
so a half-typed "62." collapsed to 62 and the next key logged 625 kg.

What the field shows, and when its text gives way to the parent's value, is the contract's
`editField` — a pure function of the field's state and one event (`type`, `value`, `settled`,
`blur`), tested key by key in `typing.test.ts`. `TypedNumber` holds that state and forwards the
input's events to it, nothing more. The e2e journeys that type key by key stay: they prove the
wiring — that React delivers those events in the order the module assumes — because `fill` inserts
a whole string in one event and never passes through the half-typed state.

A duration is typed on a number pad, which has no `:` — so, as on a timer, the last two digits are
seconds and the two before them minutes (`CLOCK` in the contract): `130` is 1:30, `2500` is 25:00,
and a bare `90` is still 90 seconds. The field regroups its digits as they grow ("13" becomes "1:30")
and shows them as typed until it is left, so `190` reads "1:90" while focused and "2:30" after. A
duration READS as the same clock everywhere (`formatDuration`), so what you read is what you type.

## The athlete-first redesign (#23)

Decided in October 2026 from `docs/ux/2026-10-ui-review.md`, and built in slices, each its own
issue under #23. What each screen IS, so a slice builds toward one picture.

### The workout screen

**One thing at a time.** The current exercise fills the screen: a mark per set — warm-up, done,
next, to do — the next set's numbers large, with − / + steppers whose steps are the contract's
(2.5 kg or 5 lb, one rep, five seconds, a hundred metres) and a tap on a number to type it, and
one Log button under the thumb. A weight whose load the athlete's equipment knows (#36, `useLoads`,
the contract's `loadOf`) steps between the weights they have instead — 20, 22, 24 on 2 kg
dumbbells, from 21 typed to 22 or 20 — stopping at their lightest and heaviest. What each set is
pre-filled with is the server's (`GET /sessions/:id/targets`): under a rule, the athlete's target —
their latest step if it was taken against the prescription and rule as they stand, else the
prescription (ADR-0026); on a manual entry, the plan's numbers for that
set, with last time's working sets beside it, a run at one weight said once (`Last time 6 × 90 kg,
8, 7 × 80 kg`, the contract's `formatSets`); a warm-up, its own line's weight scaled by the working target,
worked out as it is asked. Each is asked as it can be loaded (`setsOf`), and the target says when it
sits at "your heaviest" — under a heavier plan, or trained up to it — or was raised to "your
lightest". Beside it the logger says what moved it or held it,
per set — "Progressed to 11 × 20 kg · the plan says 10 × 20 kg", "held: set 3 did 7 of 10", "held
for effort: set 3 left 0 in reserve, asked 2" — the same words `workout_progression` says, so what
the last session did is read where the next one is done. Typing is never refused. A new weight rule in the plan editor adds one step of that equipment. "Up next" is the rest of the day, an entry to a line, a superset
drawn as one item; tapping one makes it current. The set marks are progress only: nothing is
re-opened from them, and nothing is ever added above the logger, so what is under the thumb stays
there (#63).

- **A choice holds until this device logs a set**, or goes to pick an exercise — not until the
  latest set changes: a set logged without a signal is known by its key until the server has it,
  then by the server's id, and a choice held to it was lost as it landed. What is picked is chosen
  in turn, so it takes the focus. Once a set is logged, a swap keeps the focus while a set of it is
  the one logged last, and a set of the day gives the day its focus back. **Undo chooses** the
  set's own entry, and the logger starts from what the set said — not its target — so one wrong
  number is fixed and the set logged again; only the next set ends it, not going to pick, which
  would bring back the set before it with its rest. How each of these changes what was chosen is the
  contract's `choicesAfter` (`workout-choices.ts`) — the screen holds the choices and sends it what
  the athlete did — and what they put in focus is its `workoutView`.
- **Logging moves the focus** to the entry's next set, then to the next entry in day order with
  sets left. Entries of a superset alternate, and rest starts after the round. The numbers — and a
  reserve answered — start again from what the next set asks when the set the logger logs changes:
  by where it stands in the focus, never by an id or by how many sets the session holds, so a set
  landing late, or one logged on another entry from elsewhere, leaves what is typed.
- **The rest takes Log's place** (#63) when a set is logged: **Undo · countdown · Skip**, a tap on
  the countdown adding 30 s, with the set just logged right under it — its effort, a personal best,
  "+ set" once its entry has all it asked for. The next set's numbers stay above, ready to change
  during the rest. Undo takes the set back and ends its rest. At zero it chimes — three taps on a
  steel plate — and buzzes where the device can, if the app is open, and all of it goes: Log is back, and the set just
  logged is fixed from the list from then on. No colour or banner says the rest is over: the sound
  is the cue. A set with no rest after it — a warm-up, a superset's first, a rest of 0 — keeps
  **Undo · Log** until the next set. Which of these stands in Log's place is the contract's
  `justLogged`, of the set and the rest `workoutView` shows; where the rest stands is its
  `restPhase`. The
  server keeps the rest's end (#38; +30 s and skip are writes, queued behind the sets), and the
  countdown takes it when it is later (`restCounted`), so a reload or another device counts the
  same rest. A tap is held on the phone too (`restHeldAfter`), for the rest it was tapped on — by
  how many sets that rest follows, so it holds while a set logged without a signal lands — and so
  the countdown answers at once, signal or none.
- **A rest's end told with the app closed** (#39) is the native app's, and comes from the phone
  itself: no push, no server (ADR-0032). A home-screen web app cannot be told anything closed — Web
  Push never reached an iPhone — so the web never offers it. Settings → **Rest over** chooses how:
  Off · Notification · Alarm, Alarm only on iOS 26 and later, each said in a line under the choice.
  While it is Off, the rest band offers **Tell me when rest is over**, which turns on Notification.
  iOS asks the first time a kind is chosen; refused, the screen says where to turn it back on. The
  choice is the phone's, kept in the keychain (`cedo.rest-alert`), not the account's. **A
  notification** says "Rest over" and the next set as the logger asks it (the contract's
  `restAlertOf`), and plays cedo's chime — once, and not on silent. Beside it, from the set, the
  rest counts down on the Lock Screen and in the Dynamic Island: a Live Activity the app starts,
  showing cedo's mark and the next set, which turns itself to "Rest over" at the rest's end — its
  stale date — with no push to tell it. It shows where Live Activities are allowed for cedo — iOS
  asks the first time — on iOS 16.2 and later; without it, the notification tells the end alone.
  Both are set for the end this phone counts, never the server's end read by the phone's clock. They
  follow the rest as this phone counts it: +30 s here moves them — one pressed on another device
  reaches them only once this phone opens the app — the next set's rest replaces them, and Skip,
  Undo, finishing and deleting the session cancel them. A rest that runs out has been told, and its
  alert is left: the app sees the end as it goes off, and cancelling it then would silence an alarm
  as it starts. It is kept as set, so an alarm still ringing stops at the next set, or at finishing.
  With the app in front iOS shows no notification: the band counts down and the app chimes. One
  shown while the app was closed, and its countdown, are cleared once it is back, which says the
  rest is over itself. A tap on either opens its session, from a cold start too. **An alarm** is
  AlarmKit's, for whoever trains on silent: "Rest over" with cedo's chime, again every three seconds
  through the silent switch and Focus, until it is stopped. It rings with the app in front too, so
  the app does not chime beside it — beside one iOS has set, not merely one chosen: refused since in
  iOS Settings, the rest still ends with the chime. A tap on it opens the app. Until it rings, iOS
  counts it down itself, on the Lock Screen and in the Dynamic Island. Both countdowns are drawn by
  one widget extension, `targets/rest-countdown`; the ringing alarm is iOS's own, its icon too. The
  rules are unit-tested: `src/lib/rest-alert.ts`, which of the phone's calls each change makes and
  in what order, and `src/lib/rest-alert-kind.ts`, how the kind is chosen and kept.
  `src/lib/rest-alert-device.ts` passes each call on to iOS as it is, mounts the listeners, and
  keeps the little that is the screens': a refusal's words, the band offering a notification, off
  on the web, and the tap that opened the app taken once. The countdown and the alarm are the app's
  own native module, `modules/rest-alert`.
- **Reserve is asked before Log** (#37), as one optional row in the logger, under the numbers, and
  only for a working set of an exercise measured in reps — which those are is the contract's, not
  the screen's. Whole reps, none to five, one row of segments; tapping the chosen one again takes it
  back. Never pre-filled — the answer is how the set went, not what it asked — and empty for each
  set — but for a set just undone, whose answer was given. What the set asks is said above it
  ("leave 2 in reserve"), because each working set is judged against its own (ADR-0026), and a set
  that left fewer holds the target. Once logged, the set says its reserve and asks nothing more:
  Undo, or correcting it from the session's list (#31), is how a mistake is fixed.
- **"+ set"** logs one beyond the prescription, starting from what the entry's last working set
  asked — as a set past the plan is asked (`setsOf`) — not its top set; **Add exercise** logs one
  with no entry, as a swap when a machine is taken — today's ad-hoc logging, which leaves the
  entry's progression alone.
- **ⓘ** opens how to do it — cue, instructions, muscles, the video — without leaving the session.
- **A session in progress takes over the app**: its own header — back, the day, the time since it
  started, the menu, on one line — in place of the dock or the sidebar. Back leaves it in progress,
  and the start button, from any tab, says Resume and returns to it; only Finish ends it. Notes and Finish are in the menu, Finish asked
  twice, and notes kept as the menu closes — no Save; above them, the workout's own notes, read
  only, so a bad day's rule is found on the bad day (#51); once every prescribed set is logged, Finish takes the Log
  button's place, and finishing shows the session's summary. A personal best is marked on the set as
  it is logged.
- **A session without a plan** opens on the picker; each exercise added becomes the focus.
- **Logging without a signal is unchanged** (below): the same queue, the same marks on a set waiting.

### Today

What to do next: the **next day** of the **current workout** (`GLOSSARY.md`) and Start, one tap. A
session in progress is the whole first screen. History is grouped by week, each session its
duration, sets and personal bests; tapping one opens its summary, its sets by exercise, and its
notes, which stay editable. The screen reads `GET /today` — the session in progress, the current
workout and its next day, the week — rather than joining reads to decide them. It is headed by the
day itself — "Tuesday 3 November" — not "Today", which the tab already says; on a phone Settings
is the button at its right.

As built (#25, redrawn in the design refresh's train phase), on a phone top to bottom, from 1024
in two columns (`Screen` `columns`; one column under it, as the 768 mocks draw it):

- **The week** — "3 sessions this week" over a strip of seven days, Monday first (`WeekStrip`,
  a `WeekDay` each): a day trained holds what it worked, by area; one gone by without a session is
  the raised ground; today is ringed in chalk; a day to come is open.
- **What to do now** — one card. The next day: its workout, its name large, the body it works and
  its areas' mix, its exercises each a row with its tile and what it asks (`plannedLine`), and
  Start {day}, yellow; Another day opens the workout. With a session in progress, the card is that
  session, its clock running, and Resume instead, as the start button says too.
  With no current workout, Choose a workout. Log without a plan is a secondary button under the
  card, with its glyph.
- **History** — by week ("This week", "Last week", "Week of 6 Oct"), each row its day, its
  duration and sets as separate pieces, the body it worked, and its personal bests in green under
  the trophy — "A personal best", "3 personal bests". Twenty at a time; Show older sessions asks
  for the next page.
- **A finished session** — under a plain pushed header, its date, then its time, working sets and
  bests side by side (`Stats`); a card of what it worked — the body, the muscles most worked a bar
  each (`MuscleBars`), its areas; its bests by exercise; its notes read first, with Edit (#51),
  and kept as the field is left; its sets under each exercise's tile, a line each (`SetRow`), a
  best by its trophy. The menu is gone once finished: what it held is on the page, or done.
- **A set fixed** (#31) — a set of the session's list tapped, in progress or finished alike, opens
  right below its own row (#63, `fix-set.tsx`) — never over the set being logged or its rest, which
  run on: fixing one set is apart from what is done next. One open at a time; tapping it again
  closes it. Its numbers on the logger's own `Stepper`s, how hard it was, Working set or
  Warm-up, Save — and Remove set, asked twice. Never its exercise: that set is removed and logged
  again. Delete session is last, under the sets, asked twice, and goes back to where it was opened
  from. A set of an exercise out of reach shows no measures, so offers only how hard and which
  kind. Bests and history follow, being judged on read; the next targets follow because the fix
  takes the steps from that session onward again (ADR-0026). A coach's view of the
  same session has none of it (#30).

The app says where its week starts (`startOfWeek`, local Monday); the server cannot know the
reader's time zone. Weeks and lines are the contract's `week.ts`.

### Editing a workout

The workout's page is its outline: a card per day, and each entry a row — its area's tile,
"Barbell Back Squat", "5 sets, 5 × 100 kg", then "Linear, +2.5 kg". Tapping a row opens the entry's settings in a sheet, or a pane beside
the outline on a wide screen. Each change is saved as it is made, and there is no edit mode: see
`docs/adr/0022-plans-edited-in-place.md`. Days and entries reorder, entries move between days, and a
workout is renamed where its name is shown, and its notes are read first and edited on request
(#51).

What an entry asks is two things, kept apart on screen (ADR-0026): the **prescription**, what the
plan's author set and where everyone following it starts, and the viewer's own **target**, what
their next session asks — their latest step, while it was taken against the prescription and rule
as they stand. The plan is never written to by progression; the editor shows both, so what was set
and what the logs did to it are read side by side.

As built (#26):

- **The head** — back, the name set as the title it is and edited there (`WorkoutTitle`, the
  screen's `ownHeading`), the notes under it on a card of their own — read first, as a reader sees
  them, headed Notes with the pencil at its end, folded to nine lines whose last two fade into the
  card, Show all centred under them (`WrittenNotes`, #51) — each kept as its field is left; then,
  only when something is wrong, why the plan is not saved, on a card ringed in red. Saved, or on its way, nothing is said on
  screen; a change on its way marks the status `aria-busy`.
- **The plan's menu** — the ⋯ beside its name (`PlanMenu`): pin or unpin it, and, for who edits
  it, transfer it to a group, the groups it can go to shown at once, each asked twice. Seldom used,
  so not on the page; the page says only where the plan is and that it is pinned, as meta pieces
  under the name (`WorkoutPlace`).
- **The outline** — each day a card: its name (edited where it reads, kept as the field is left
  and put back if left empty — no day is nameless), ↑ ↓ and the bin; what it works as written, its
  areas' mix and legend beside the body (`plannedSets`, from the draft, so it follows an edit
  before it is saved); each entry a row — its area's tile, the sets, `3 sets, 10 × 20 kg`, then
  the rule, `Double 8–12, +5 kg`, and the viewer's target after it, `next 12 × 40 kg`, only when
  it differs from the plan (`entryPieces`); a manual entry whose sets differ says each run of
  equal sets, `1 set 6 × 90 kg, 2 sets 8 × 80 kg`; a superset's letter before its name. Add
  exercise and Start {day} side by side at the foot of a day, Add day at the foot of the plan. An
  unavailable exercise's row says so, with the bin.
- **Adding exercises** — the picker (`ExercisePicker`), titled for what it adds to, "Add to
  Lower A", with Back to put it away; each exercise a row of its area's tile, its muscles and the
  small body map, ending on a + or the place it was picked in; Add N at its foot. The session's
  Add exercise opens the same picker.
- **An entry's settings** — its fields (`EntryEditor`, below), then where it is in the plan: the
  day it moves to (`Segmented` while the days fit a line, `Select` once they do not), ↑ ↓ within its
  day, the bin. In a sheet on a phone; on a desktop, a pane
  beside the outline (`Screen` `columns`), which waits with a line until an entry is chosen. Kept
  open by the entry's key, so it follows the entry as it moves and closes once it is gone. The
  outline and the pane scroll each on their own (#50): an entry on the fifth day opens beside it,
  not at the top of a page scrolled past them, and another chosen opens at the pane's top. Back
  and the name are pinned across both, as any screen's title is — in the outline's column they
  were cut to its width, and scrolled away; the notes and the plan's line scroll with the outline,
  so a long note takes no height from the pane.
- **Removing** a day or an entry is asked twice (`RemoveButton`, `ConfirmButton`'s rule as a
  glyph): it is saved at once, its id with it, and cannot be taken back. A plan keeps one day
  (`canRemoveDay`).
- **Saving** is `src/lib/plan-sync.ts`, unit-tested: a change is sent at once if the schema
  accepts the plan, one save at a time — a change made meanwhile goes when the last answer comes,
  as the plan then stands — each with the version it was made from. The ids the server gives what
  is new are learned from its answer by position and carried by key, so the next save keeps them.
  A refusal puts the plan back as last saved and says why — and with it any change made while the
  refused one was on its way, which was built on it; a 409 reads the plan again and says it changed
  elsewhere, and a failed read is a refusal, so the page is never left Saving. A plan read
  meanwhile is taken only when it is newer and nothing is unsaved; a name and notes read again
  with other values start their fields from those.
- Delete sits under the outline. A reader sees the same outline with nothing to change but Start
  and the pin, and Duplicate into my group at its foot — and opens an entry read only, its sets in
  two columns, where **Your next session** and **Change** are still theirs: a target is its
  person's, not the plan's.
- `/workouts/:id/edit` redirects to the workout's page, for old links.

**An entry's settings** (`EntryEditor`, ADR-0026). The first version laid every field out at one
weight, in one stack: a label such as "rest" read like the cue under it, and a double's range and
increment sat beside each other under the reps with nothing saying they were the rule's. So the
editor is titled sections with the widest space between them, and three levels of text — a
section's heading, a field's label, then help (the rule's sentence, the cue) — never two at one
look. In order, because what the rule is decides what every field below it means:

1. **Progression** — the mode, one `Segmented`: only the rules that fit the exercise's tracking mode,
   from the contract's one function the plan save and MCP also ask (`Double | Linear | Manual` for a
   lift; `Linear | Manual` for a hold, where Linear adds seconds; `Distance | Manual` for a run). Then
   the rule's settings — from / to and the increase for a double; the increase, and after how many
   cleared sessions, for linear, a hold's Linear and Distance. Which a rule has, and what each
   becomes when its field is emptied, are the contract's (`ruleSettings`). Last, one plain sentence saying what it does: "Climb from 8 to 12
   reps at the same weight. When every working set reaches 12, add 5 kg and start again at 8."
   Manual says "Nothing moves these numbers but an edit to the plan." There is no beginner or
   power-user switch: the rules are the guided view, Manual the notebook.
2. **Sets** — warm-ups and working sets counted, then what they ask, labelled for the mode:
   - **Under a rule**, two columns, always — **Plan**, the prescription, edited here, and **Your
     next session**, the viewer's own target, read only, with **Change** to set it by hand, which
     offers only what the rule moves (a double's reps, inside its range, and weight; linear's
     weight; a hold's seconds; a run's distance, its time following in proportion). Under a double
     the reps read **Start at**, one choice of the range's values — `Segmented` while they fit a
     line, `Select` once they do not — so reps outside it cannot be entered. Shown even when the two are equal: a column that comes and
     goes from one entry to the next teaches less than one always there. Editing the prescription
     or the rule says, as information, "your next session restarts from the plan (you were at
     12 × 40)" — no confirmation, because the reset is derived, not written: put it back and the
     target is back, for everyone who has not trained since. The number of working sets and the warm-ups restart
     nothing.
   - **Manual**, one column, a line per working set — reps, weight, reps in reserve — so a top set
     and its back-offs are written as on paper. Switching a manual entry whose sets differ to a
     rule asks first to use set 1's numbers — what the rule moves or judges — for every set.
   - **Warm-ups** are lines of their own, reps × weight, under either mode. Under a rule their next
     session's weight follows the working target in proportion, worked out as shown, never stored,
     so editing one takes effect at once; on Manual, or when the working sets have no positive
     weight to follow, a warm-up asks what it says.
   - **Under a rule, reps in reserve** is one row for **All sets**, and **Vary by set** opening a row per working
     set, so reps in reserve can ramp. While the sets differ the rows stay open, and the way back to one row
     is **Same for all sets**, which asks first to use set 1's for every set. A difference is never hidden
     behind a summary — the first editor showed set 1's reserve for all three, and a tap wrote it
     over the other two.
3. **Rest and superset** — the rest, and the superset's letter or none, one `Segmented`.
4. **Cue** — the one line for the athlete.

The rules behind each — which rules fit, what a target may differ in, how warm-ups scale — are the
contract's; the editor lays them out. What a person read at a glance and what an AI wrote through
MCP are one plan: nothing the contract accepts is left without a place on this screen.

### Finding exercises

Search, and a muscle filter grouped by region; each row its main muscles, and the video's thumbnail
when there is one. The picker leads with what you have logged lately, marks what the day already
has, and adds several at once. A new exercise starts from its muscles, their loads an even split
that totals 100, to adjust. Its tracking mode is chosen when it is created and read only after: a
plan's rules and every logged set were measured in it, so tracking a movement differently is a
duplicate (ADR-0026).

As built (#27):

- **A row** (`ExerciseRow`) leads with its area's tile, so every name starts on one edge — its
  name, its three most loaded muscles (`mainMuscles`), and the small body map lit where it works.
  A line of notes says anything else short — Pinned, In this day, the group that owns it — and
  missing equipment has a line of its own. The video's thumbnail is on the exercise's page.
- **The filters** (#52) are the same three in the library and the picker (`ExerciseFilters`): whose
  — All, Mine, Library, Pinned, then each shared group of yours by name (`ScopePicker`, the
  contract's scope with its group) — what it works (`MuscleFilter`: Muscles until one is chosen
  from Upper body, Core and Lower body, `MUSCLE_REGION_LABELS`, in a grid two to a line on a phone
  and three on a desktop), and what it needs (`EquipmentFilter`: My Equipment or Any Equipment).
  The Workouts tab has the first. Each is a `FilterTrigger`, a segment of one bar as wide as the
  list — the look of reps in reserve — opening a sheet laid out for what it holds; Clear filters, small
  under the bar, clears them, never the search — not an × beside it, which narrowed the bar as a
  filter was set. The defaults are short so the three fit a phone's width:
  as pills on a line scrolling sideways, the third was cut at the screen's edge.
- **A list longer than a page** — the library, the picker, the Workouts tab, History — ends in a
  button asking for the next (`ShowMore`, `api/paged.ts`), never a dead end.
- **The picker** leads with the five exercises logged most lately (`GET /exercises/recent`: the
  person's own logs, latest first, of exercises they can still see), then All exercises; searched or
  filtered, only the matches. A tap chooses, with a check; Add N adds them together, in the order
  chosen, the first of them opened or put in focus — they are done in that order. What the day or the
  session already has is tagged, and still pickable — a second squat is a real plan.
- **A new exercise's muscles** are split evenly as each is chosen or dropped, so the form is valid
  the moment one is chosen; once someone sets the loads, they are theirs — a muscle chosen joins at
  nothing — so editing an exercise never undoes what was saved (`withMuscleToggled`).
- **The video plays where it is shown** (`VideoPlayer`), on the exercise's page and in How to: its
  thumbnail with a play mark, and the provider's player in its place once tapped — a link with no
  thumbnail, as Vimeo's, a plain panel to tap. The player is not loaded until then; the thumbnail
  is, from the provider's image host (YouTube's), wherever a row or a page shows it. Off the web, or
  for a link no player shows, Watch the video opens it.
- **An exercise's history** is a card, a session to a row: its sets on one line, warm-ups
  included, a run of sets at one weight said once — `5 × 40 kg, 5 × 60 kg, 5, 5, 4 × 105 kg`
  (`formatSets`) — and its day under them. An athlete's history of an exercise reads the same.

### Progress, and the tabs

**Today · Workouts · Exercises · Progress** — and Athletes, for a coach (below). Settings is in
Today's header on a phone, at the sidebar's foot on a wider screen. Progress is the training review — sessions a
week and the streak, days skipped, work per muscle against the period before, and what has stalled,
is falling or is drifting — the same read the AI gets, over HTTP.

As built (#28): `GET /review?weeks=` answers `TrainingReview`, now a contract schema the route
and `training_review` both say; the tab looks back 4, 8 or 12 weeks.

- **How consistently** — a week, the streak, the longest gap, as numbers; how many sessions, and
  when the last was.
- **What needs attention** — Stalled, Falling, Harder each time, each a line of why it matters and
  a row per exercise (`stallLine`, `fallingLine`, `driftLine`: drift said as reserve, as it is
  asked) — or "Nothing has stalled or slipped"; with nothing logged, no verdict at all.
- **Days trained** — every planned day of the workouts trained in the period, in plan order, and
  how many times — a day never trained says Not trained, in red: the day skipped is the one most
  worth seeing.
- **Work per muscle** — named, in sets by its share of each exercise, against the period before,
  a bar against the most worked (`Meter`, `muscleRows`); a declined muscle in red wherever it is
  listed, and those beyond the most worked under their own heading.
- **Bodyweight** (#42, `BodyweightCard`) — under the review, over the same weeks
  (`GET /weigh-ins?weeks=`): the latest weigh-in and its change since the latest before the period
  (`bodyweightTrend`, `trendParts`), today's typed in the reader's unit and dated by the device's
  calendar (`calendarDayOf`), and the period's weigh-ins and the latest before it, a week's until all
  are asked for. Then the
  notes (#41). The year of birth is said in Settings.
- The review is a read the cache catches up on behind a set, never awaits (`lagging` in `READS`):
  it costs a whole aggregation, and nothing the next set does depends on it.

### Desktop

Two panes where reading side by side helps: a workout's outline beside the entry being edited, the
exercise list beside the exercise, Today's next session and week beside the history — and the
session: the set just logged and the exercise in focus, beside the day and its sets (`Screen`
`columns`). One column 700 points wide made the Log button the loudest thing on a desk, which it is
not there. A session left open is resumed from the start button at the top of the sidebar, its
clock running; a sheet opens in the middle of the
screen, not from its bottom edge. The sidebar carries the product's name and the account.

**Each column its own scroll (#50).** The page does not scroll on a desktop screen of two columns:
the title stays above them, the footer below, and each column scrolls between — so a pane stays
beside whatever the list or the outline is scrolled to. In one page scroll the pane sat at the top
of the page: choose an entry on the fifth day of a plan and its settings opened several screens
above, out of sight. `position: sticky` was the other way: web-only, outside React Native's types,
and its height worked out by hand around the title and the footer; two scrolls take theirs from the
layout, and hold on native. The wheel scrolls the column under the pointer, and each keeps its
scrollbar — on Windows mid-page, but the only cue that a pane scrolls on its own. A screen asks for
this with `Screen` `columns`, never with a `Columns` and a scroll switched off: one switch, so the
two cannot disagree. `Columns` that are a part of a page — a review, the period above it and
bodyweight below on Progress, and inside an athlete's pane — stay in the page's one scroll. A
window dragged across the tablet width loses its scroll position, as it changes layout.

As built (#29): the exercise chosen from the library opens in a pane beside the list
(`ExerciseDetailView`, a pane on a desktop — its title and Edit at its head), the list kept; the
sidebar names the product at its head, and at its foot Settings and who is signed in. On a phone it opens over the list in a sheet
(`ExerciseSheet`), put away with its × or a tap around it, as an entry's settings are over a plan:
it was a screen of its own, which an installed app gave no way back from. Its editor, pushed from
inside the sheet, is not covered by it (`useFocused`); the sheet is there again on coming back. Its
address, `/exercises/:id`, opens the library with it open, either way.

### Your equipment

**Settings → Equipment** (#34, `EquipmentForm`): what you have to train with, a card of chips by group,
with shortcuts that tick several at once (a cable column, an adjustable bench, a full gym). An item
that holds the load, ticked, opens its weights under a rule in its card — a row of three under From,
Step and To, in your unit — starting where the
contract says (`defaultWeights`: a bar from the bar), and a second pulley from the first's. The
checklist edits a draft whose weights may be half-typed; Save refuses weights half typed
(`unfinishedWeights`), saves weights left wholly empty as not known (`equipmentInputFrom`), and
replaces the whole list. The Settings row says at its end whether it is described yet
(`equipmentCount`).

**Doable** (#35): until you have said what you have, the library and the picker offer everything
and the library asks you to say (`EquipmentPrompt`); after, they offer what you can do, with a
switch to everything (`useDoableFilter`, `EquipmentFilter`) — the filter is the server's. An exercise you cannot do
says "Missing equipment" on its row, in a plan's outline, and on its page; a plan keeps it.

### The coach's view

A coach is an editor of a group an athlete shares their training with (ADR-0021), and reads it —
never writes it. As built (#30):

- **An Athletes tab, offered only to a coach** — someone with at least one athlete sharing with
  them (`GET /athletes`). Its trigger stays in the navigator unshown otherwise: the headless tabs
  know a route only by its trigger. Reached by its address with nobody sharing, it says so.
- **An athlete's page** (`AthleteView`): under their name their handle, the groups they share
  through and their age, as pieces; the session they are in now, if they are — a card that opens its
  sets so far, what it has worked lit on the body — then their Progress, the same `Review` and periods as your own tab
  (`GET /athletes/:id/review`) and their bodyweight over the same weeks (#42, `BodyweightCard`) —
  their age, from the review, beside their name —
  then what they have to train with (#34, `AthleteEquipmentCard`), then their notes (#41), then
  their history by week (`PagedHistory`, as Today's). Nothing on it changes their training.
- **Their notes and weigh-ins are what a coach writes** (#41, #42, ADR-0021 amended): `Notes` and
  `BodyweightCard`, the same cards as on your own Progress, under `/athletes/:id/…` in place of
  your own routes. Each note offers Edit to its author, and each note and weigh-in Remove to its
  author or the athlete — the server says which (`canEdit`, `canDelete`); the card only shows it.
  A weigh-in names who took it only when that is neither the reader nor the athlete
  (`weighInParts`): a coach's, on the athlete's own Progress.
- **Read again on coming back, never polled.** They train on their own device, so nothing the coach
  does marks it stale: on regaining focus the page asks who shares again, and only then — while
  they still do — their reads (`useReadAthleteAgain`). A share ended is learnt first, so their reads
  are never asked again only to be refused; every read of theirs is asked only while they share, and
  the page says "Not shared with you" instead. A session of theirs is read each time it opens.
- **A session of theirs** opens read-only, under the name its row gave it (`openedSessionName`):
  whose it is and its day under that, then what it came to and their notes, beside the sets by
  exercise. An exercise opens their history of it — what it is and whose (`ExerciseIdentity`), its
  trend and sessions — and only one the coach can see: one they cannot has no name, and no
  way in. Each screen past the list has a way back (`Screen` `onBack`): an installed app has no
  browser Back.
- **A plan out of the reader's sight is "Plan unavailable"**, never "Without a plan" (`sessionName`):
  the athlete's own plan, read by their coach; a group's, after leaving it.
- **On a desktop**, the athletes beside the one open, in the address (`/athletes?open=<id>`), as an
  exercise in the library — the list the narrow column here (`Screen` `columns`, `narrow: 'main'`),
  since each row opens a whole training beside it; in the pane their review keeps to one column
  (`Columns` `stacked`).
- **Their reads are of `athlete` in `READS`**: they write it, on their own device, so nothing the
  coach does awaits it — their own sets least of all. Renaming an exercise, or a group change,
  still refreshes it behind.

### The look

The gym's own vernacular, the colour code of calibrated plates — red, blue, yellow, green, white —
used **only for state, and one meaning each everywhere** — save the mark (below), a yellow plate
drawn only where the product's name is, never as a control:

| Plate | Means, and only means |
| --- | --- |
| yellow | act now — the next set, the action to take, the session waiting for you |
| green | a personal best |
| red | careful — something went wrong, or a change cannot be taken back |

Blue and white went with the redesign (ADR-0033): the rest is an outlined control with a chalk bar,
and a warm-up is its icon. A body area's colour is the other colour on a screen, and only fills
what an area's colour may.

Everything else is chalk on a charcoal ground — a selection too: a chosen segment or chip and the tab you
are on are chalk, never yellow, so nothing chosen is taken for the next thing to do. Weight and reps are set large in Barlow
Condensed with tabular figures, everything else in Barlow — bundled with the app, so a self-hosted
instance asks nothing of a third party and the installed app works offline. Fewer boxes: hierarchy
from type and space, a card only around something acted on as one. Where a set is logged, nothing
is smaller than 48, as everywhere (ADR-0033). Dark only, still.

**Space says what belongs together** (#24 review — "it is not clear which element is connected with
which"), and **it belongs to the parent** (ADR-0034). Four gaps, no others: `section` between the
parts of a screen — the set just logged, the exercise in focus, the day, the session's sets;
`group` between the items of one; `label` between a label and what it labels; `tight` between a
title and its meta. A part has no margin: the `Stack` holding it says the gap. One left edge: every
line of text on a screen starts on it — a row pads only above and below — and the row open beside
its list has its ground raised past that edge rather than pushing its text in. A number shown large has its
unit after it on the same line, smaller and quieter — "102.5 kg" — in its own well, with − and +
under it; the weight's well beside the reps', as the session mock draws them.

**A secondary action is a glyph** — back, the menu, close, undo, remove, how to, the arrow back to a
session, the pin and the transfer moving something to another group — the design's set
(`assets/design/icons/`, compiled by ADR-0035), each glyph one meaning, and always named aloud
(`IconButton`'s `label`). Undo is an arrow turning back, never a circle, which reads as reload;
removing something from what is being edited is the minus. What cannot be taken back — deleting a
workout, leaving a group — keeps its words and is asked twice (`ConfirmButton`); at a row's end it is
asked twice where it stands (`RemoveButton`), a member's the minus and a token's its word, Revoke,
busy until the server has answered. Its touch area is a
full control: boxed, 44 square, where it stands alone; borderless and small in a line of text. What
the screen is for keeps its words: Log set 2, Finish session, Add exercise. Every value is in `src/ui/tokens.ts`; the primitives are the
only thing that reads them.

**The mark** (#61) is a yellow plate face on, its steel insert at the hub, with a wedge of shadow
across its right side that opens it into the c of cedo — chosen over a barbell, the five plates edge
on, and a bare letter for reading at 16px as well as at 128. Its yellow is the product's name, not a
state: `brand` in the tokens, apart from `color.accent`. It stands large where you come in, on a
desktop's sidebar beside the name, and on a phone beside Today's date — nowhere else.

## The API client

A hand-written typed `fetch` client, not Eden Treaty. See `docs/adr/0015-no-eden-treaty.md`.

Three layers, so the same route table serves more than the app. `transport.ts` sends one request and
parses its response — plain `fetch` and the contract. `client.ts` is `createApi(request)`, every route
the app calls, auth included. `http.ts` is the app's adapter: the base URL (`Platform`, env), the
signed-in credential, the 401 handler, and the app's `api`. The e2e harness is the second adapter: it
builds a client per user it signs up, from the test process, so fixtures are typed and parsed like
everything else rather than `fetch`es evaluated inside the page.

Every response is parsed with the **same contract schema** the API validated it against. On a
mismatch the client throws `ContractDriftError` with the exact JSON path. That is deliberately loud:
it lands in `console.error`, which fails the WebView run and hands the message to whoever is
iterating. Compile-time types say nothing about what a running server returns.

`useSubmit` is the one piece of shared screen mechanics: a busy flag, a message, and per-field errors
read from the contract's own `details` array. Anything that is not an `ApiError` — a drift, a dead
network — is re-thrown into the console rather than flattened into "something went wrong", because
hiding it would hide exactly what the client exists to catch.

### A weight is read in the person's unit

Every weight on screen is formatted and typed through `useWeightUnit()` — `formatEffort(…, unit)`,
`formatWeight(g, unit)`, and `DimensionInput`, which asks for the field in that unit itself. Never a
bare `formatWeight(g)`: that is kilograms, whatever the person chose in Settings. Storage is grams
either way; `fieldFor('weight', 'lb')` types pounds and stores the grams they are.

### What a write makes stale is derived, not listed

Every read declares, once, the source it is OF and the sources it EMBEDS — `READS` in
`packages/contract/src/reads.ts`. A `Workout` embeds `exercise`, because each entry carries its whole
exercise; a session embeds `workout`, because it points into its plan. A write names only the source
it changes (`useWriteTo('exercise', …)`), and `affectedBy` derives the rest: the reads OF it are
awaited — the next write may depend on them — and the reads that embed it refetch in the background.
A write that makes nothing stale — creating a media link, which is an exercise's only once the
exercise is saved with it — is a plain `useMutation`. A write to more than one names them all: a fix
to a finished session (#31) writes `['session', 'target']`, the second refreshing the targets
whose steps it took again, which a set logged leaves alone. The other writes that move a target say
so the same way: finishing a session and deleting one write `['session', 'target']`, setting a
target by hand (**Change**) writes `target` alone, and a plan save — an edited prescription or rule
restarts the targets — writes `workout`, which the targets are OF. So the plan's Your next session
column, its outline's `· next`, and the next session's logger refresh with them. The targets embed
`equipment` too: they are asked in weights it loads (#36).

It used to be per write: each mutation listed what else it touched, and the lists had gaps nobody
could see. Renaming an exercise left the open plan, its progression and a live session showing the
old name for the whole `staleTime`. Query keys are flat — `[read, ...args]` — for the same reason: a
key nested under another was refreshed with it by accident, which is a dependency written nowhere.

A write the server REFUSES because what it names is gone or out of reach (404), or conflicts with
what is stored (409 — finished on another device, a session already in progress), may mean the
screen's picture is stale, because someone else's write changed it. `useWriteTo` then reads again what
the write was OF, the reads it would have awaited; when nothing has moved, it is a cheap re-read.
Not the ones that embed it, because nothing was written. A session whose plan the lifter had just
lost to a coach's edit used to keep showing it for the whole `staleTime`, inviting the same refused
set again.

Every read but the token list embeds `group`, because membership decides what it may answer:
leaving a group takes its plans, its exercises, and the names they lent your history. A group write
in the app — create, add, remove, leave — refreshes the groups and their members, and everything
else behind them. Someone else removing you still reaches the screen only the refused way above, as
it must: nothing in this app was written.

Leaving is `useDeleteOf('group', …)`: the group's own members are not asked for again by the screen
that left. Nothing else is skipped, on purpose. A plan from that group still open in another tab is
asked for again and says it does not exist — which, for you, it no longer does. Skipping it would
leave the plan on screen, inviting writes the server now refuses.

A delete (`useDeleteOf('workout', remove)`) refreshes none of the reads keyed by the id it deletes —
`[read, id]` is the thing itself — after it succeeds, or when it answers 404 because someone else
deleted it first. The detail screen that deleted the thing is still mounted when the refresh runs;
it asked for the thing again, was told it does not exist, and said so on the console, which fails
every e2e journey. Removing the query does not help: the mounted observer recreates it and asks
anyway. The keys are derived from their shape, not listed per delete, so a new read keyed by the id
is covered without anyone remembering it; they are collected once the screen showing them is gone.

A new read is a row in `READS` and a key in `keys`, whose type refuses one without the other and a
key that does not start with its read's name. The contract's T1 tests state each embedding as
behaviour; nothing ties `embeds` to the Zod shapes themselves, so a read that starts carrying another
source's data needs its row changed by hand.

### Configuration reaches the bundle only through dot access

The app reads no build-time configuration: the native app's server, the one thing it was used for
(`EXPO_PUBLIC_API_URL`), is asked for at runtime since #78. Should a variable come back, two things
cost a cycle each before:

- `process.env.EXPO_PUBLIC_X` — **never** `process.env['EXPO_PUBLIC_X']`. Expo's Babel plugin
  substitutes `EXPO_PUBLIC_*` for static member access only; bracket access is left alone and
  evaluates to `undefined` in a built app, so a native build threw "must be set" no matter what was
  set. Grep the bundle: with bracket access neither the value nor the name appears in it. Declare
  the variable as a real property in a file under `apps/app/types/`, which lets dot access coexist
  with `noPropertyAccessFromIndexSignature`.
- That file is **not** `expo-env.d.ts`. That filename belongs to the Expo CLI, which regenerates it
  and rewrites `tsconfig.json`'s `include` on every `expo start` / `expo export` — a declaration put
  there is deleted the next time either runs, and the app then fails to typecheck with an
  index-signature error that points nowhere near the cause.

### A rejected credential ends the session

`transport.ts` reports every `unauthenticated` answer to a request that sent a token, with the token
it sent; the session (`src/auth/session.ts`, made once in `http.ts`) signs out only if that is still
the token in use — a late 401 for a previous user's token must not sign the next one out. Every rule
about who is signed in is in that module, unit-tested (`session.test.ts`). The provider subscribes to
it, and clears the query cache whenever it says signed out — the one line of it in React, since the
cache is the root layout's.

Without it a token revoked elsewhere — signed out on another device, or simply expired after a month
— left every screen showing "Authentication required" with no way back to the login form. The guard
for it revokes the session server-side and then navigates WITHOUT a reload, because a reload would
exercise the restore-on-startup path instead, which is a different thing that already worked.

### Where the token lives

`src/auth/token-storage.ts` branches on `Platform.OS`: the OS keychain on native, `localStorage` on
web, with `expo-secure-store` imported lazily so the web bundle never evaluates it. The session takes
it as its `TokenStore`, so its tests use a fake one and never touch either.

**It branches rather than using a `.web.ts` file split, and that is not a style choice.** Metro picks
platform variants by extension, and this repo imports with explicit `.ts` extensions everywhere,
which resolves the literal file and silently skips the variant. The app called `expo-secure-store`
in a browser and every sign-in died on `getValueWithKeyAsync is not a function`. One file that
branches in the open cannot fail that way.

Documented tradeoff: a token in `localStorage` is XSS-reachable. Accepted for a self-hosted app with
no third-party scripts; moving to an httpOnly cookie touches this file and the login handler only.

### Auth status is not a boolean

`'loading' | 'signed-in' | 'signed-out' | 'unreachable'` — the session's `snapshot()`. On first paint
the stored token has not been read yet, and a router that treats "not known yet" as "signed out"
flashes the login screen at a returning user for one frame before bouncing them back.

`unreachable` is a stored token the server could not be asked about: no signal (the transport's
`NetworkError` — `fetch`'s own rejection is a bare `TypeError`, which a bug throws too), or the server
down behind its proxy (a 5xx, said in the console). Nobody refused it, so it is kept. The signed-in shell shows "Can't reach
your server", with **Try again** and **Sign out**. It used to be cleared like a rejected one, which
the installed app made the ordinary case: opened at the gym without a signal, it signed its user out
into needing a password, and a signal, to get back in. Only a 401 ends a session.

## The web build is a SPA, not prerendered

`app.json` sets `web.output: "single"` — one `index.html`, no server rendering.

**One bundle, deliberately.** Expo SDK 58 turns on async routes for web — a chunk per screen,
fetched on first navigation — and `app.json` turns them off (`asyncRoutes: { web: false }` on the
`expo-router` plugin). Each deploy replaces every chunk, so a tab left open across one broke on its
next first visit to any screen; expo-router caches the failed lazy import, so the error boundary's
"Try again" could never recover, and only a manual reload did. For an app behind a login on a home
server, splitting buys little load time and costs that. With one bundle, navigation never fetches
code.

Build output (`/_expo/static/*`, `/assets/*`) is content-hashed: served as files with a year-long
immutable header — only on a 2xx or 304 — and a missing file is a **404**, never the SPA fallback.
The Caddyfile and `e2e/server.ts` do the same, and `e2e/harness.e2e.ts` pins it.

`"static"` prerenders one HTML file per route, which cannot work for a route whose parameter is only
known at request time. Opening `/exercises/<id>` directly — a shared link, or just reloading a detail
screen — served markup rendered without that id, the client hydrated with it, and React threw
`#418: Hydration failed`. Every dynamic route was affected, and the route sweep never caught it
because it only visits routes without ids.

Nothing here wants server rendering: the whole app is behind authentication and is served from
someone's NAS, so there is no SEO and no first-paint budget to defend. Caddy's fallback is
correspondingly simple — `try_files {path} /index.html`.

## Logging without a signal

The app is online first. Offline it does one thing: log sets into a session started online, when
the signal drops mid-workout (#9). Opening the app and starting a session still need a signal. It
is TanStack Query's own queue, kept in memory, with no persistence library:

- A session's sets and its finish share one `scope` (`sessionQueue` in `src/api/write-to.ts`), so
  they run one at a time, in the order made. A finish never overtakes a set logged before it.
  Finishing without a signal therefore waits too, and goes once the sets before it have.
- Offline, they wait (TanStack's `onlineManager`: the browser's online and offline events on the
  web, expo-network on native, where TanStack sees no network of its own — `src/api/device-state.ts`),
  and go when the signal is back.
- A set's `Idempotency-Key` is made once, when it is logged. A send that gets no answer, or a 5xx,
  is retried under it, up to ten sends, with TanStack's own wait between them: a second, doubling to
  thirty (`src/api/retry.ts`, a plain module with its unit test). A refusal is not retried. Neither
  is a set that runs out of sends: it is dropped, and the screen says why, so no set holds the
  queue, or the finish behind it, forever.
- A set not yet sent shows at once, as "not sent yet" (`UnsentSets`). When one is held up (no
  signal, or sent again), one line asks: "Keep cedo open — N sets will be sent when the signal is
  back". The logger is held only while a set's first send is on its way, as before. Once one waits,
  the next is logged behind it. Logging has its own `useSubmit`, so a waiting set never holds the
  Finish button.
- A set the server has stored is no longer "not sent yet", though its send is not done until every
  read it changes has been read again — the session's own can come back well before Today's. The
  session's sets carry the key each was sent under, and `setsOfSession` (`src/api/pending.ts`)
  counts a set whose key the server has once, as stored. That missing match was the one hazard an
  architecture review found in this queue, so the queue stays TanStack's.
- Closing or reloading the app before the signal returns loses the sets still waiting. Accepted:
  offline is the rare case, and anything done online wins.

A set is stamped when it reaches the server, as always. So after a late send, the rest timer counts
from arrival.

## The installed app

`public/` is copied into the export as is: `index.html` is the template Expo injects the bundle into,
and carries the manifest link and the tags iOS reads instead of a manifest. `manifest.webmanifest`
and the icons sit beside it. The icons are rendered from `public/icons/icon.svg`; its comment gives
the command.

**Installed on an iPhone, the status bar is iOS's own** (#61). `index.html` sets no
`apple-mobile-web-app-status-bar-style`: iOS draws an opaque bar tinted by `theme-color`, and the
page starts below it. `black-translucent`, which drew the page under the clock, made iOS 26+ size the
page one status bar short — `100%`, `dvh` and `svh` all left ~59pt of the body under the tab bar,
sheets and scrims stopping as high. iOS reads the style when the app is added, so an install made
before keeps it until added again; for those, `index.html` still sizes the page by hand in
standalone — the short height plus the top inset it lost, capped at `100lvh` — which changes nothing
where the inset is 0.

iOS 26+ also blurs the top ~30pt of an installed app's page (seen on iOS 27.2, a known bug), under either status bar style, as it
blurs a native app under its header; a title at rest sat half in it, and a solid bar behind the
clock (a pseudo-element) did not stop it. So on an installed iPhone `#root` starts 12pt lower —
a title's capitals clear the blur at rest, and what scrolls there takes it as a native list does —
and in those 12pt a real element, `#top-edge`, is fixed: a fixed, opaque, full-width box over the
edge is reported to make iOS paint its colour in place of the blur. Inside the page the dock
sits over the home indicator, its padding the inset less 12pt (`HOME_INDICATOR_OVERLAP`), as a
native one does. All of it can be seen only on a device — neither a desktop browser nor the e2e
WebView is standalone — so a change to it is proved on a phone, installed, opened twice (the first
opening runs the shell it kept).

The service worker keeps the **app shell**, and nothing else: the one document, and the bundle it
names. It is authored in TypeScript (`src/pwa/`), and `bun run export` bundles it on its own into
`dist/sw.js`, served from the root so its scope is the whole app. It is registered only in a build,
never over the dev server. The rules live in `shell-cache.ts`:

- **A page of the app** is answered from the kept document at once, while the network's copy
  replaces it for the next opening (stale-while-revalidate). So an install opens instantly and
  without a signal, and a deployment arrives one opening late.
- **Build output** is answered from what was kept, or fetched once and kept: it is content-hashed.
- **A new document is kept only once its bundle is.** Two bundle generations stay, because a page
  still open on the old document asks for the old bundle. An error page is never kept.
- **`/api`, writes, and other origins** are never touched. A stale read of training data is a
  wrong one, and a set logged without a signal is #9.

## Development runs the same shape as production

`bun run dev` starts the API on :3000 and Metro on :8081. The app calls the relative path `/api` in
both, because `apps/app/metro.config.js` proxies `/api/*` to the API — the development counterpart
of the Caddyfile.

That indirection is the point. Pointing the app at `http://localhost:3000` instead would make every
development request cross-origin, which would need CORS on the API, which the whole three-container
shape exists to avoid. Without the proxy the app came up looking fine and every request 404'd
against Metro. See `docs/09-deployment.md`.

`CEDO_DEV_API_ORIGIN` overrides the target if the API is not on :3000.

## The native app

iOS only, through AltStore Classic (ADR-0032); Android has its package name and nothing else. A
development build is made on a Mac with Xcode, CocoaPods and a free Apple ID — no Expo account,
no EAS. Setting up a Mac for it is in `docs/research/2026-11-native-app.md`, "Setting up this Mac".

```bash
bun run dev:api                                    # the API on :3000
cd apps/app
bunx expo run:ios --no-bundler                     # prebuild, pods, build, install on the simulator
bunx expo start --dev-client                       # Metro, whose /api proxy reaches the API
```

- **The app's first screen asks for the server** (#78, `app/(auth)/server.tsx`; its rules are
  `src/auth/server.ts`). In development it is Metro, whose `/api` proxy reaches the API:
  `localhost:8081` on the simulator, and on a phone the Mac's address on the Wi-Fi, `:8081`. It is
  kept in the keychain beside the sign-in, shown on the sign-in screen with Change server, and in
  Settings with this app's version beside the server's.
- **On your iPhone**: `bunx expo run:ios --device`, signed by the free Personal Team of the Apple ID
  in Xcode. The first install is trusted under Settings → General → VPN & Device Management, and
  the phone asks for local network access. A free team's install stops opening after seven days:
  run it again. If the app says "The Internet connection appears to be offline" while Safari on the
  phone reaches Metro and Local Network lists cedo as allowed, restart the phone: once, iOS applied
  the permission only after a restart.
- **`ios/` and `android/` are never committed** (Continuous Native Generation). Every native setting
  is in `app.json` and its config plugins. `expo run:ios` does not apply a changed plugin option to
  an `ios/` that exists: regenerate it with `bunx expo prebuild --platform ios --clean`.
- **A native module is never reached on the web.** It is imported lazily behind `Platform.OS`, as
  `token-storage.ts` and `chime.ts` do, or it has a web implementation of its own, as expo-crypto
  and expo-network have.
- **The app's own native code is a local Expo module** under `modules/` (#39): Swift, autolinked
  by prebuild, and reached with `requireOptionalNativeModule`, so the web and a build without it
  get null, never a crash. `modules/rest-alert` starts a rest's countdown and rings its alarm
  through AlarmKit, which it links weakly: the app still opens on an iOS before 26, and never
  offers the alarm there.
- **An extension is a target under `targets/`**, added to the project by `@bacons/apple-targets`
  at prebuild: its Swift and its `expo-target.config.json`, nothing generated. The one there is the
  rest's countdown (#39), a widget that shares no App Group with the app, which AltStore's
  re-signing would rename (ADR-0032). The release carries it, and the AltStore source lists its
  permissions with the app's, since AltStore checks both. Prebuild warns that `ios.appleTeamId` is
  missing: none is committed, since `expo run:ios --device` signs every target, the extension too,
  with the team it is given, and a release is unsigned.
- **The contract runs on Hermes too**, React Native's engine, which lacks a few built-ins Bun and
  every browser have. `index.ts`, the app's entry, gives it `Array.prototype.toSorted` before any
  module runs (`src/lib/hermes-builtins.ts`); the others it lacks are listed there, and
  `hermes-builtins.test.ts` fails on the first use of one in the app or the contract — all but the
  RegExp `v` flag, which no pattern can tell from a path such as `/vi/` in a string.
- **What differs on native**: a set's idempotency key takes its random bytes from expo-crypto, since
  React Native has no `crypto`; TanStack Query hears the network from expo-network and the app's
  focus from `AppState` (`src/api/device-state.ts`); the rest's end is a bundled sound and
  expo-haptics (`src/lib/chime.ts`), and a local notification or an alarm with the app closed
  (`src/lib/rest-alert-device.ts`, expo-notifications with remote notifications off, and AlarmKit
  through `modules/rest-alert`); a video opens outside the app, from its picture or the button
  below it.
- **The keyboard is the app's to manage**, where a browser does it unasked. Every scroll moves a
  focused field above the keyboard (`automaticallyAdjustKeyboardInsets`); a numeric field's number
  pad, which has no key to lower it, gets a bar with Done, as Safari's has (`TypedNumber`); a tab's
  label is held to one line, where iOS broke "Workouts" in the middle (`DockTab`). A pinned footer
  stays under the keyboard, as it does in Safari: Done, Return or a tap elsewhere lowers it.
- **`bun run shot`, `gallery` and `e2e` are web only.** They prove the screens both platforms share.
  Nothing proves native layout, the keyboard, safe areas or sound but a device.

**After a native change, on the phone** — the smoke test:

1. Sign in. Kill the app and open it again: still signed in.
2. Start a session and log a set. The rest counts down and ends in the chime — three taps on a
   steel plate — and three buzzes, heard with the silent switch on, any music lowered while it
   plays. Undo it.
3. In flight mode, log a set: it shows as not sent yet. Leave flight mode: it is sent.
4. An exercise's image shows. Its video's picture, and Watch the video below it, open the video
   outside the app.
5. Settings → Connect your AI shows this server's MCP address.
6. Nothing sits under the clock or the home indicator. On sign-in, Password can be reached with the
   keyboard up. A weight or reps field's number pad has Done above it, and Done brings Log back
   into sight.

## Seeing what you built

```bash
bun run shot /exercises            # render, screenshot to .artifacts/, print console errors
bun run shot /workouts --tablet
bun run gallery                    # every screen in use, mobile and desktop, to .artifacts/gallery/
bun run shot /kit --anonymous      # every part of the design kit, drawn by the app's own parts
bun run e2e                        # static routes at phone width, the tablet shell, the journeys;
                                   # fails on any console error, including any failed read
```

`bun run shot` is the inner loop: edit a screen, run it, **read the PNG**, read the errors. Both the
sidebar bug and the platform-resolution bug above were found by looking at the picture, not by an
assertion.

`bun run gallery` is the outer one, for judging how the app looks and flows rather than whether a
route renders. It seeds an athlete three weeks into a block — a four-day plan, dated history, a
session half done with rest running, an exercise with a video, a coach's club — and photographs
every screen and the states inside them (the picker open, a set mid-rest) at a phone's width and a
laptop's, each down to its end, a frame per viewport — every scroller on screen scrolled together,
so a desktop's two columns read side by side as they are laid out. `.artifacts/gallery/index.html`
lays mobile and desktop side by side. `--only <state>` and `--layout mobile|desktop` narrow it.
`--out <dir>` writes to `.artifacts/<dir>` instead, and `--before <dir>` lays an earlier gallery's
frames beside the new ones, state by state: a restyle is read against what it replaced. Its first
state is `/kit`, the design kit drawn by the app's own parts (ADR-0017, amended). An
empty account cut at the fold hid every problem in `docs/ux/2026-10-ui-review.md`; this is what
found them.

The harness reveals a target before touching it (`scrollIntoView`, then click) and can wait for a
selector whose id is not known ahead of time. Both exist because their absence produced failures
about viewport geometry and query timing rather than about the app.

Adding a screen: give every element a `testID`, add it to the sweep in `e2e/routes.e2e.ts` and, for
a journey, to its driver in `e2e/screens/`, and run `bun run e2e`. The harness fails on any console error without a single hand-written assertion, so
the sweep is coverage rather than a set of expectations. See `docs/10-testing.md`.

## One rule is calibrated differently here

`max-lines-per-function` is 50 across the repo and **120 for `.tsx` files in the app**.

The rule is a proxy for complexity, and it is a good one for imperative code. A declarative render
function is a different shape: a form with six fields is a hundred lines of markup with one branch
in it, and splitting it into `<TopHalf>` and `<BottomHalf>` makes it harder to read, not easier.

Every genuinely separable piece has been extracted — `Loaded`, `FormError`, `MuscleOptions`,
`TokenList`, `History`, `EntryEditor`. What remains long is markup. If a screen approaches 120 lines
it is usually because it grew a rule, and the rule belongs in `@cedo/contract`.
