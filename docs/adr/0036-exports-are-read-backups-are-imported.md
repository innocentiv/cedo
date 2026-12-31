# 0036 — Exports are for reading; a backup is what is imported, and importing only adds

**Status:** Accepted (2026-12-31). Built.

## Context

A person cannot take their data out of cedo. They want two things that pull apart: tables to open in a
spreadsheet, and a file that carries their training and workouts to another account, perhaps on
another instance. A table for reading wants names, one unit and local times. A file for importing
wants structure, base units and exact instants.

Other trackers settle it differently. Strong's CSV cannot be imported again. Liftosaur's JSON replaces
everything in the account. LiftLog's backup merges by id, and its CSV is kept apart as text for reading.

## Decision

### Two exports, for reading only

- **The training log**, one row per set, and **the athlete's file**, each as CSV or XLSX, chosen by the
  person. The training log's XLSX adds a sheet with one row per session.
- **In the reader's terms**: weights in their weight unit, named in the header (`Weight (kg)`);
  distance in metres; reps in reserve, never RPE; times in the zone the device sends, since the server
  cannot know it.
- **A set's number counts its exercise's sets in that session**, warm-ups included, not those of its
  series: the table names no plan entry, so an exercise planned twice in a day would show two sets 1.
- **CSV is for programs**: commas, decimal points, UTF-8 with a byte order mark. Excel splits a CSV by
  the system's list separator, so where that is a semicolon it opens as one column. **XLSX is for
  spreadsheets**: its cells are typed, so every locale reads them right.
- **Text that a spreadsheet would run as a formula is prefixed with `'` in CSV**, at its start and
  after a semicolon or a line break inside it, where Excel may cut the line. Names and notes can
  be someone else's words: a shared workout's, a coach's. It alters the text, which a file never
  imported can afford. XLSX needs none: its text cells are text.
- **XLSX is written by our own code**, over `node:zlib`. A prototype was a few dozen lines, wrote
  50,000 rows in about 30 ms, and opened in macOS Quick Look with dates and decimals right.

- **The file is fetched, then saved.** The app asks with its token in the `Authorization` header; a
  link would carry it in an address, which servers log. A browser then downloads the file, and the
  native app offers it in the share sheet. cedo on an iPhone's home screen has no downloads and may
  open its share sheet only straight from a tap, so there the file is made on one tap and saved on
  the next.

### One backup, versioned JSON

- **Contents are chosen when it is made**: everything, or workouts only, which carries nothing about
  the person. The same choice is offered when importing.
- **Everything** is finished sessions with their sets, steps (those set by hand cannot be worked out
  again), athlete records, year of birth, equipment, weight unit, favourites, the person's own
  workouts and exercises, and any shared one their training used or they pinned that they can still
  see: they could duplicate it today. Each says whether it was their own.
- **References are keys local to the file**, never database ids. An id means nothing on another
  instance, belongs to someone else on this one, and must never be trusted.
- **Nobody else is named.** A record says only whether the person wrote it themselves.
- **`version` is a promise**: every later cedo imports every earlier version. A file of each version is
  kept as a test fixture (`packages/contract/src/fixtures/`). The file is strict, so any field more is
  a new version.
- **What the account had and the file does not is counted in it** (`leftOut`): photos, and the sets and
  plan entries of exercises out of reach. The import can then say so. A version newer than the server is
  refused, saying to update the server.

### Importing adds, and never replaces

In one transaction, under the person's row lock, after a preview worked out by the same code:

| In the file | Already there when | Otherwise |
| --- | --- | --- |
| Exercise | one they can see has its name and tracking mode | created as theirs, if it was the person's own, they pinned it, or something imported uses it |
| Workout | one they can see has its name, notes and plan | created as theirs, if it was the person's own, they pinned it, or a session imported followed it |
| Session | one of theirs started at the same instant: a person has one session at a time | added, following its workout |
| Steps | they have steps on that workout: taken again, with the sessions coming in | kept as they were, targets set by hand included |
| Favourite | they pinned one that is the same, by the rows above | pinned |
| Weigh-in | that day has one | added |
| Athlete note | one has the same words | added, up to the limit of notes |
| Year of birth, equipment | they have said theirs | set |
| Weight unit | they have trained or weighed in | set |

A coach's note arrives with no author, as when a coach's account is gone.

**Whatever cedo hands over, it takes back.** An account holds things older than today's rules: a
weight or a progression rule its exercise would not be given now, a cue of several lines. They are
copied as they are; only what the database cannot hold is refused. And a backup is read as an import
would read it before it is handed over, so one that could not be imported fails when it is made, not
when it is needed.

## Consequences

- A restore into a fresh account and a second import of one file are the same operation.
- A workout edited since the backup comes in beside the edited one, under the same name. The preview
  names it first.
- Where the person has trained on the same workout already, targets the file had set by hand there are
  lost, since theirs stand between its steps. The preview names the workouts whose targets change.
- Undoing an import is by hand, which is why there is a preview.
- **Left out of a backup, and said so on the screen**: uploaded photos (video links are kept), a session in progress,
  groups and who shares training, passwords and access tokens. Sets of an exercise the person can no
  longer see are in the training log as "Unavailable exercise", but cannot be imported, since a set
  needs its exercise; the preview counts them.
- A backup is limited by the API's request size, 12 MB. A year of five sessions a week, 25 sets each,
  measured 1.7 MB, and ten such years imported in about three seconds: the limit is years away, and
  raising it would mean every instance's proxy too.
- **No MCP tool.** An AI already reads all of this through its own tools, and an import writes years
  of training at once: a person's action, as deletion is. `docs/07-mcp.md` says so.
- A person exports only their own data; a coach cannot export an athlete's.

## Rejected

- **One format for both.** A CSV that can be imported needs ids and base units, which spoils it for
  reading, and it cannot hold a plan.
- **Replacing the account's data on import.** One wrong file would destroy years of training.
- **Merging by database id.** It fails for the main case, another account.
- **Working every step out again.** It loses targets set by hand, and those taken against a plan since
  edited.
- **A spreadsheet package.** `exceljs` was last released in 2023 and pulls in many others; `xlsx` on npm
  has two unfixed advisories; `hucre` is months old. What we write is one bold header, widths and dates.
- **Photos inside the JSON.** It would make most of the file images and soon pass the size limit. An
  archive can hold them in a later version.
