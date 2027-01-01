# Testing

Four tiers. Each answers a different question, and putting an assertion in the wrong tier is how a
suite becomes slow, flaky, or quietly stops proving anything.

| Tier | Where | Answers | Cost |
| ---- | ----- | ------- | ---- |
| T1 contract | `packages/contract/**/*.test.ts` | Is the domain arithmetic right? | milliseconds |
| T1 app modules | `apps/app/src/**/*.test.ts` | Do the app's own rules — who is signed in, on which server, what the installed app keeps, when a set is sent again, what the phone has set to tell a rest's end — hold? Does the native app's engine get what it lacks? | milliseconds |
| T2 integration | `apps/api/src/**/*.test.ts` | Does the API behave, and does it match the contract? | seconds |
| T3 UI | `apps/app/e2e/*.e2e.ts` | Does every route render without exploding? | seconds |
| T4 performance | `apps/api/src/test/perf/*.perf.ts` | Will this survive real data on cheap hardware? | minutes |

T1 and T2 run in `bun run check`. **T3 and T4 do not**: `bun run e2e` builds the web bundle and
drives a real WebView, and `bun run perf` needs its own database at production volume. Run `e2e`
after any change under `apps/app`, and `perf` before a release or after touching a query or index.

## The rule that shapes all of it

**All behaviour is tested on the backend.** The UI holds no domain logic, so there is nothing in it
worth a behaviour test; every rule lives either in `@cedo/contract` (T1) or in a service (T2). This
is why T3 can be three assertions per route instead of a test suite of its own, and why the frontend
needs no component-test dependency. See `docs/01-architecture.md`.

The one exception is behaviour the app owns and no backend can: **who is signed in on this device**
— the stored token, restoring it, a late 401, a keychain that throws. It lives in a plain module
(`src/auth/session.ts`) that imports neither React nor React Native, and is unit-tested beside it
with `bun test`, a fake keychain and a fake API. So does **which server the native app talks to**
(#78) — the address as typed, whether it is a cedo server, plain HTTP only to a local address, and
the sign-in forgotten before another is kept — in `src/auth/server.ts`, with a fake fetch and a
fake keychain. So does **what the installed app keeps** to open
without a signal — the shell's caching rules, in `src/pwa/shell-cache.ts`, tested with a fake cache
and a fake network. The service worker wiring them to the browser is driven for real by a journey
that registers it, takes the site down, and opens the app. And **when a logged set is sent again**
— only for no answer or a 5xx, under its idempotency key — in `src/api/retry.ts`; and **how such a
set counts on the workout** until it is sent — done, dated once when it was logged and after every
stored one, waiting, held up, and whether the next set waits for its first send — in
`src/api/pending.ts`. A journey covers
the queue itself: sets logged offline, sent once back online, and one whose answer is lost still
stored once. And **what the phone has set to tell a rest's end** (#39) — set for the end the phone
counts, moved by +30 s, cancelled when no rest runs or its session is finished but left once it
runs out, the chime kept from sounding only beside an alarm iOS has set, a kind kept only once iOS
allows it, one kind at a time, changes applied in order, and the kind kept in the keychain; the
countdown set beside a notification and ended with it, ended at once when a rest runs out in front,
what was shown while the app was closed cleared once it is back, and the session a tap opens — in
`src/lib/rest-alert.ts` and `src/lib/rest-alert-kind.ts` (the kind), with a fake phone that records
each of its calls. Components are still never tested: see
the amendment to `docs/adr/0017-webview-for-ui-verification.md`.

One plain module beside them is not the app's state but its engine's: **what Hermes, the native
app's engine, lacks** (#77). `src/lib/hermes-builtins.ts` gives it `toSorted` before anything runs,
tested against what the built-in does, and its test fails on the first use, in the app or the
contract, of a built-in Hermes still lacks — Bun runs every other test, and has them all.

## T1 — contract

Pure functions, no database, no DOM: `takeSteps()` (every progression rule's truth tables, taken
as production takes steps), the unit converters, `parseMediaUrl()`, and
every `.refine()` invariant such as muscle loads summing to 100. Most of the domain's correctness is
proven here, which is what makes the thinness rule affordable everywhere else.

So is a numeric field's editing (`editField`, in `typing.ts`): what stays on screen while a number
is typed, and when it gives way to the parent's value. `typing.test.ts` drives it key by key, as
the screen does, in milliseconds — including the case on native where the value changes under a
focused field, which no e2e journey can reach.

So is what the workout screen shows (#24): the focus (`workoutView`), how what the athlete chose
changes (`choicesAfter`), and what the logger asks of the focus (`loggerAsks`) — the next set, and
another once an entry has all it asked for, as its last working set asked; its marks; the lines
beside it; what it is logged against; and the key it starts again by, which a set logged or undone
changes and a set landing late, or logged on another entry, does not. And what stands in Log's place
once a set is logged (#63, `justLogged`), with what the phone holds of the rest (`restHeldAfter`):
`just-logged.test.ts` goes as the athlete does — a set logged, +30 s, Skip, Undo, a set landing
late, the next set — through `workoutView`, with a time handed in and no browser. A journey proves
the taps reach these rules; it does not re-check them.

`isomorphic.test.ts` additionally asserts the package imports nothing but `zod` — the dependency
boundary is a test, not a convention.

## T2 — API integration

One `*.test.ts` next to each `service.ts` (a service whose only entry point is another module's
route — `progression`, reached through the workout routes and through finishing or correcting a
session — is tested there), driven
through `app.handle(request)` (the harness's `wire`) so requests traverse the real
Elysia lifecycle: validation, the auth macro, the error handler. No socket, no port.

A service's PURE half — rows in, answer out, like `progression/evaluate.ts`, or `slugify` in
`group/service.ts` (tested by `group/slug.test.ts`) — is tested directly beside it, with no
database. It is still the service's rule, kept in the API because
only the API runs it; the contract is for what more than one side needs.

So is what an MCP tool says. Every formatter in `mcp/format*.ts` is what its service answered in —
a contract value, but for the library's audit — and text out, and is tested by a call in the `format*.test.ts` beside it: the whole text, every branch — the
empty answer, the singular, the thing out of reach. `mcp/format-imports.test.ts` keeps a format file
from loading the database, so the tests stay what they are. The tools themselves are tested through
the wire (`mcp/mcp.test.ts`), for what only the wire shows; see
`docs/playbooks/add-mcp-tool.md`, step 5.

The progression rules are the one exception, made by ADR-0012 and kept by ADR-0026: their maths
(`step`) and the one loop that runs it (`takeSteps`) live in the contract though only the API calls
them, because their truth tables are the rules' specification, and T1 (`progression.test.ts`,
`take-steps.test.ts`). Truth tables and loop must share a package for the tables to test the loop
production runs. Reading a target — `evaluate.ts` — is the API's, as above, and its rules are
tested in `evaluate.test.ts`. Two parts sit elsewhere:
- **The definition it shares with `takeSteps`.** `standingTarget` (the latest step if it still
  counts, else the prescription) is the contract's, because the loop needs it there.
- **The run behind the latest step.** How many sessions stand behind a target, and whether it was
  set by hand, is worked out in the SQL that reads the steps (`progression/entries.ts`), so it is
  tested through the routes (`steps.test.ts`).

Two things are mandatory in every module:

- **Cross-user and cross-group ACL isolation.** A user must get `404`, never `403`, for something
  they cannot see — `403` confirms it exists. For an ownable kind, its entry in the shared
  ownable suite (below) is that proof; its own test file adds isolation only for what is its own.
- **`expectContract(Schema, res.body)` on every response**, read through `wire`: the raw JSON, as
  the real frontend receives it with plain `fetch` plus Zod. The harness has no typed client. Eden
  Treaty, which it once had, revives ISO date strings into `Date` objects; asserting against the
  revived value would drift the contract toward accepting `Date`, which would then break the
  actual client. See `docs/adr/0015-no-eden-treaty.md`.

Three suites guard what every module must share, and each fails rather than skips when something
new is not covered. See `docs/adr/0019-visible-relations.md`.

- **`test/membership-lost.test.ts`** — a member is removed through the real route, then every GET
  route and every read-only MCP tool is read as them. It enumerates the routes off the app and the
  tools off `tools/list`, so a new read path without a case fails it. Each case also declares
  whether it named the group's things while the caller was a member, so "shows nothing afterwards"
  cannot pass because it never showed anything.
- **`modules/ownable/ownable.test.ts`** — what every ownable must do identically (access, scopes,
  search escaping, keyset paging, favourites, transfer, duplicate), run once per kind in `KINDS`. It
  reads every `ownable()` table off the schema and fails when one has no entry; the per-kind test
  files keep only what is the kind's own.
- **`db/raw-sql.test.ts`** — scans every `sql` template outside `db/`, `write*.ts`, tests and the
  diagnostics exemption, and fails on the name of an owned table. It is the hole lint cannot see: a
  correlated subquery against a raw table needs no import.
- **`modules/session/sets-in.test.ts`** — scans `modules/session/` and fails on the stored
  `entry_id` of a set read outside `setsIn`, the relation that says which entry a set answers as
  its reader reaches it. A column is not an import either. It sees the column named off the table,
  not a whole row selected, nor the stored column `setsOf` carries: a guard against the join
  written again, not a proof.

### The database

`docker-compose.test.yml` runs a throwaway Postgres with `fsync=off` and a tmpfs volume. Under
`bun test --parallel` each worker gets its own database (`cedo_test_w3`), created on demand by
`ensureDatabaseExists`; migrations run once per worker, and every table except `muscles` is truncated
between tests. `TEST_DATABASE_URL` is a safety interlock: with `NODE_ENV=test`, `DATABASE_URL` is
ignored entirely, so a stray `bun test` cannot truncate a real instance. Bun sets `NODE_ENV=test`
only when nothing has: an exported `NODE_ENV`, or one inherited from a parent that loaded `.env`,
once sent the suite to the development database. So two guards hold it:

- `test/preload.ts`, loaded by `bunfig.toml`, sets `NODE_ENV=test` for every run from the repository
  root (`test/environment.test.ts`). Bun reads `bunfig.toml` only from the working directory.
- `makeApi` in the harness refuses to start unless `NODE_ENV=test`, wherever `bun test` was started
  (`apps/api/src/test/harness-guard.test.ts`).

Both regression tests run a child `bun test` on a `*.probe.ts` file, a suffix a bare `bun test` does
not collect, so the probe runs only when its test starts it. Tests also live beside plain scripts:
`scripts/skills-lock.test.ts` covers what `bun run setup` reads from `skills-lock.json`, the committed
file included: a newer skills CLI rewrites it in a format setup may not know.

A test is called stuck after 30 seconds (`test/preload.ts`), not Bun's five. Nearly all take
milliseconds, but on a busy machine five ran out, and a test cut short leaves a transaction open that
deadlocks the next one's truncate. A deadlock right after a timeout is that, and not a wrong database.

### Passwords

`test/preload.ts` hashes passwords at argon2id's least cost. Nearly every test signs people up, over a
thousand hashes a run, and at full cost they were 70% of the suite's CPU and half its time. The API
has no weaker mode: the change is to `Bun.password.hash` in the test process, before a test loads.
`lib/password.test.ts` runs the API's own module as the server runs it, and fails unless what it
stores, and the decoy a missing user's sign-in is timed against, are hashed at full cost. The e2e
journeys talk to a real server process, so they hash at full cost too.

## Guards over the whole repository

Some rules hold for no single module but for the repository as a whole. Lint reads one file at a
time and cannot hold them, so each one has a check of its own in the gate (#83):

- **Dead code: `bun run deadcode`.** knip (`knip.jsonc`) fails on an export
  nobody imports, a file nothing reaches, and a dependency nothing uses. `noUnusedLocals` sees one
  file; this sees them all. It runs twice:
  - everything, with tests counted as users. Only the contract's index has its own exports
    checked: the API and the app import it, and a route's default export is Expo's;
  - `--production`, for files and dependencies only. A source file only tests reach is test tooling,
    and belongs under `src/test/`. An export only its test uses is fine there: the plain modules
    are tested through exports like that.

  An "unused export" usually needs only its `export` dropped, and `noUnusedLocals` then catches
  anything truly dead. A file knip cannot reach (one started by `Bun.spawn`, by a Dockerfile or by
  hand) is an entry in `knip.jsonc`, with its reason. Never read a member off a dynamic import
  (`(await import('@cedo/contract')).Media`): knip then counts every export of that package as used.
  That one line hid 28 dead exports.
- **Dependencies: `test/dependencies.test.ts`.** Every installed package has a row in
  `docs/dependencies.md`, and its upstream is the repository the installed package names
  (`docs/02-conventions.md`, "Dependencies").
- **Units: `test/unit-conversions.test.ts`.** No conversion factor sits beside `*`, `/` or `%`
  outside `packages/contract/src/units.ts`, time included (`docs/02-conventions.md`, "Units").
- **Raw SQL: `db/raw-sql.test.ts`**, above.
- **The look: `test/ui-style.test.ts`.** Only the kit styles, space belongs to the parent, and
  colour keeps one meaning each (ADR-0034): no colour outside `tokens.ts`, no `StyleSheet`,
  `View` or `Text` from `react-native` outside `src/ui/`, no `StyleSheet` in an area's parts
  (`src/ui/session/` and the rest), no margin and no negative value in the kit, no area's colour outside the tile, the mix and the area block, no `style` handed to a kit
  part. An exception is listed with its reason, and one nothing needs any more fails.

## Coverage

"All behaviour is tested on the backend" is measured, not assumed (#83). `bun run test` runs the
suite with coverage, writes `.artifacts/coverage/lcov.info`, and `scripts/coverage.ts` fails the
gate on any measured file that breaks this rule:

- **Every file has 90% of its lines and 90% of its functions run by a test.** It is checked per
  file, because a total lets a well-tested module hide one nobody tests.
- **A file no test loads counts as none covered.** Bun leaves such a file out of its report
  entirely, which is how a module nobody tests stays invisible. The script lists what should be
  there and finds it missing.
- **Measured:** every file of `packages/*/src` and `apps/api/src`, and the app's plain modules,
  read from invariant 7 in CLAUDE.md. Name a new plain module there and it is measured.
- **Left out, each with its reason in the script:**
  - tests and their probes;
  - the test and perf harness (`src/test/`);
  - the table definitions, whose only functions are index callbacks that drizzle-kit runs, and
    which the migrations and the perf guards check;
  - the server's boot file, which the e2e journeys run;
  - the test database's tooling;
  - the perf suite's own seed. The seed an instance runs at boot is measured like any other file.
  
  Components are never loaded by a test, so they need no exclusion.
- **A file under the floor for a reason** sits in `test/coverage-baseline.json` at its own numbers,
  with the reason beside them. The gate fails if it falls below those numbers, and fails if it rises
  above them until the entry is raised to match. So a baselined file only goes up. Once a file
  reaches the floor, its entry is deleted.

Bun's own `coverageThreshold` is not used. Under it, a run below the threshold exits 1 with no
message while its summary says "0 fail". It also checks each file only against one number, and
never sees a file no test imports.

What the rule cannot say is whether a test asserts anything. A line run by a test that checks
nothing counts as covered. That is what watching each test fail is for (CLAUDE.md, working notes).

## Why the perf and e2e files are named `.perf.ts` and `.e2e.ts`

`bun test` only collects files with `.test.`, `_test_`, `.spec.` or `_spec_` in the name, so neither
tier is picked up by a bare `bun test` — which is exactly what is wanted: both need infrastructure
that `bun run check` must not require.

The corollary is a trap. `bun test apps/app/e2e` matches nothing and **exits 0**, reporting success
for a suite it never ran. Both scripts therefore pass explicit paths beginning with `./`, which bun
treats as files rather than filters:

```jsonc
"perf": "CEDO_PERF=1 bun test ./apps/api/src/test/perf/*.perf.ts",
"e2e:only":  "bun test --concurrent --max-concurrency=8 ./apps/app/e2e/*.e2e.ts"
```

If either ever prints "0 files were searched", the glob is wrong — not the suite empty.

`e2e` and `shot` **rebuild the web bundle first**, because both serve `apps/app/dist`. Without that,
editing a screen and running either one tests the previous bundle and passes. `e2e:only` skips the
rebuild when the bundle is known to be current. And run e2e in the FOREGROUND: backgrounded, the
WebView loses the session it was started from and every journey fails after several minutes.

## T3 — UI verification

The design's art is compiled from SVG files (ADR-0035), and `apps/app/scripts/design-assets.test.ts`
holds it: the committed files are what `bun run design:assets` would write now, every muscle is on
the body map, every area has a glyph, and the icons are exactly the manifest's. It reads data, not
components. Every part of the kit is drawn on `/kit`, which a route test renders and the gallery
photographs first.

A restyle is read against what it replaced. Before the first screen changes, keep a gallery apart:
`bun run gallery --out <dir>`. After it, `--before <dir>` lays that gallery's frames beside the new
ones, state by state, in its `index.html`, to be read frame by frame. It judges what changed; the
journeys still say whether it works.

Planned with the frontend (`docs/08-frontend.md`). Deliberately not behaviour tests: they check that
every route renders, that nothing throws, and what it looks like. Every e2e test fails automatically
on any console error, and always writes a screenshot the AI reads back. See
`docs/adr/0017-webview-for-ui-verification.md`.

A journey that needs data the UI does not make — a second person, sixty exercises — sets it up from
the test process with the app's own client: `page.client()` to act as the page's user,
`signUp(name)` for anyone else. Typed and parsed by the contract, and awaited, so a fixture has
finished when it returns. Never a `fetch` evaluated inside the page: untyped, ids spliced into
strings, and easily fired without being awaited.

The harness never sleeps a fixed time either. After opening a page or clicking, it waits until the
page is **quiet**: no request in flight, counted by the capture shim, and its thread free, for a
moment, and never longer than a cap (`Quiet` in `e2e/harness.ts`). A scroll to an element ends when
the element stops moving. These were sleeps of 700, 250 and 120 ms, 563 of the suite's 610 seconds.
Before leaving a page the harness also waits for what that page still reads, since navigating aborts
it and the shim reports it as a failed request. A journey about to change what those reads would be
answered waits for them itself, with `page.settled()`, which fails if they never end.

**Eight journeys run at once**, in one process against one API: each signs up people of its own, and
almost all of its time is waiting. What a journey may not do beside others is change the instance
itself. The one that closes sign-up is `test.serial`, and `e2e/journeys.test.ts` fails on another
that is not. More than eight at once is no faster, and slow enough that waits run out.

A journey that fails one run in twenty has found something: read what was on screen before reaching
for a longer wait. Running side by side found four, all there before: a sound closed while it was
starting, a button that moved as a save landed, a site sharing its port with another program, and a
credential revoked while the page was still reading with it.

A journey drives the app through **screen drivers** (`apps/app/e2e/screens/`, gathered by
`screens(page)`): a driver per screen, grouped by area, each owning that screen's test ids and
waits, so a journey says what a person does — `app.session.entry(0).log()` — and asserts what they
see. Among the drivers a test id lives in exactly one: renamed, it breaks one line, not every
journey that passes through the screen. (The route sweep is the exception by design — a table of
routes and the screen each shows.) `e2e/journeys.test.ts` fails if a journey touches an element
itself; it may still navigate (`goto`), wait (`until`, `settled`), type into what has focus (`keys`, `press`)
and set up data (`client`). A driver's wait is for what the person would see: a form that saved is
no longer SHOWN, but it is still in the page — a tab keeps its stack mounted — and the same goes for
counting rows.

## T4 — performance

```bash
bun run db:test        # once, starts the throwaway Postgres
bun run perf           # the gate: seeds on first run, then ~1s
bun run perf:report    # writes .artifacts/perf.md with every plan
bun run perf:seed      # force a rebuild of the perf database
```

### Why it exists

Two failures will hurt a self-hosted instance, and neither is application code: an accidental N+1,
and an index the planner does not use. Both are invisible at development volume, which is the whole
problem — a sequential scan over 500 rows takes microseconds and every test passes.

So T4 runs against its own database (`cedo_test_perf`, selected by `CEDO_PERF=1`) holding 250,000
set logs, 10,000 shared exercises, 1,000 plans and 5,000 sessions. It is seeded once and reused; the
integration harness never touches it. "Seeded" means THIS seed FINISHED: its last step writes a
marker (`perf_seed_completed`) and its first removes it, so a seed interrupted part way is rebuilt
rather than reused — a half-built library once failed the trigram guards for want of rows. The
marker holds a hash of what built the database (`seed-perf/marker.ts`), so editing the seed, the
muscles or a migration rebuilds it on the next run; `perf:seed` is only for forcing one.

It is seeded into the state it would SETTLE in, not the one a bulk load leaves: the seed ends with
`VACUUM ANALYZE`, and the suite counts — read-only, through `pgstattuple`, before measuring anything —
the pages GIN indexes still hold pending, and fails if there are any. A timing measured against a
pending list describes nothing (see `docs/05-database.md`). None can be pending today, since every GIN
index is `fastupdate = off`; the check guards the seed and the next index.

### The assertion classes, in order of what they are worth

**1. Query count is identical at two volumes.** This is the N+1 detector and it is structural — it
holds or it does not, on any machine. Each hot path declares the one dimension that would grow an
N+1 (page size, plan size, history depth, group count) and is run at both ends of it. A threshold
(`expect(count).toBeLessThan(8)`) needs a guessed number, and the guess is wrong the moment the query
changes shape. See `docs/adr/0018-n1-detection.md`.

**2. The plan uses the intended index and scans nothing large sequentially.** An index that exists
but that the planner rejects looks identical in the schema, identical in a code review, and identical
in a fast test on 500 rows. The suite `EXPLAIN`s the statements a service **actually issued** —
captured by the query recorder in `db/client.ts`, not re-typed — so an assertion cannot drift away
from the code it is guarding.

**3. The slowest statement is under a budget.** Weakest of the three, because it is machine
dependent. The budgets are ceilings that catch a dropped index, not targets.

**4. A paginated path reads in index order, without a Sort.** `ordered` names the tables a list must
walk in `ORDER BY` order so `LIMIT` stops at the page size. An index whose order does not match the
query is still *used* — to find the rows — and then every matching row is sorted to return one page,
so assertion 2 passes over exactly the cost the index was added to remove.

A migration that changes an index is measured against the new schema, freshly analyzed: the
migrations are part of what the seed's marker hashes, so a new one rebuilds the perf database.

### What the planner is allowed to decide

Not every sequential scan is a defect. On a small table it is the correct plan, and asserting against
it there would be cargo cult. `noSeqScan` therefore names tables explicitly, and only ones the seed
grows to production volume.

The search path is the clearest example: for a rare term Postgres uses the trigram index, and for a
common one it walks `exercises_name_id_idx` in order and stops at the page size. Both are correct, so
the hot path asserts only the absence of a sequential scan, and a separate test pins the trigram
index with a deliberately selective term — the case where it must earn its place. The muscle filter
has the same shape, and the same pair of tests.

The corollary is a rule about seed data: **make it as lopsided as the real thing.** Uniform data
gives the planner no reason to choose the selective plan, so the index that exists for exactly that
case is never exercised and looks like dead weight.

### What this suite has already caught

- `GET /exercises` read all 11,000 visible rows and top-N sorted them **on every page**. The
  composite `(owner_group_id, name, id)` index cannot serve the default `scope=all`, where the filter
  is `owner_group_id in (…52 groups…)`: there is no plan that walks 52 index ranges in merged name
  order. Adding `exercises_name_id_idx` on `(name, id)` took it from 2.4ms and 332 buffers to 0.15ms
  and 48, and made it constant as the library grows.
- `GET /sessions` sorted every session a user owns on every page. Its index was `(user_id,
  started_at desc)` while the keyset cursor is a row comparison on `(started_at, id)` — the comment
  in the service claimed the two matched, and they did not. Adding `id` to the index was believed
  to fix it, and **did not**: Drizzle's `.desc()` builds `DESC NULLS LAST`, the query's `DESC`
  means `NULLS FIRST`, and the planner used the index to find the rows and then sorted all of them
  anyway. Nothing failed, because "the index is used" was true. That is why assertion 4 exists, and
  why the index is now `.desc().nullsFirst()`.
- Both the media and favourites tables were empty in the first version of the seed, so their joins
  read `Seq Scan on media (rows=0)` — which looks like a pass and measures nothing.
- `exercise_muscles_muscle_idx` appeared to be dead: zero scans across every guarded path, which
  would have made it pure write cost on every exercise write. It was the SEED that was wrong. The
  first version gave every muscle the same number of exercises, and with no rare muscle the planner
  never had a reason to enter through it. Skewing the library the way a real one is skewed —
  hundreds of chest movements, a handful for the adductors — the planner picks it immediately and
  reads 68 rows instead of walking the library. Uniform test data hides the only case an index
  exists for.

### Adding a guard for a new endpoint

1. Add an entry to `HOT_PATHS` in `apps/api/src/test/perf/hot-paths.ts`: a `run(fixtures, size)`
   that calls the **service**, and the one `dimension` that differs between `small` and `large`.
2. If the endpoint reads something the seed does not populate, extend `db/seed-perf/`. An empty table
   makes every assertion about it vacuous.
3. Run `bun run perf:report` and read `.artifacts/perf.md`. Fill in `noSeqScan` and `indexes` from
   the plans you actually see — never from what you assume the planner will do.
4. **Prove the guard fails.** Drop the index (`drop index …` against `cedo_test_perf`) or reintroduce
   the N+1, run `bun run perf`, and confirm it goes red with a message that names the problem. A
   guard that has never failed is a guard nobody has tested.

### In production

`pg_stat_statements` and `auto_explain` are enabled by container flags — no application code — and
surfaced by `GET /admin/status` and `GET /admin/slow-queries`, and by the `platform_status` and
`db_slow_queries` MCP tools. Both surfaces call the same functions, so a stranger's slow instance can
be diagnosed remotely and the AI sees exactly what a person would. Statements are normalised by the
extension (`$1` placeholders, never literal values), so this cannot disclose anyone's data.

## Commands

```bash
bun run test:changed   # inner loop
bun run check          # format, lint, typecheck, dead code, doc links, T1 + T2 with coverage
bun run e2e            # T3, after any change under apps/app
bun run perf           # T4, before a release
bun run check:all      # the three together
```
