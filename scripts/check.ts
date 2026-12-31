/**
 * `bun run check` — the gate. Formats, then runs every other part side by side, since none reads what
 * another writes: the tests are most of the time, and the rest costs nothing beside them.
 *
 * `--ci` (`bun run check:ci`) verifies the formatting and writes nothing.
 *
 * Each part is a script of its own in package.json, to run alone while fixing it. Every `lint:…` and
 * `typecheck:…` there is a part, so a new one cannot be left out.
 *
 * `--no-orphans`, here and on this script itself: a gate killed half way must take its tests with it.
 * Left running, they and the next run's truncate each other's tables.
 */
import pkg from '../package.json'
import { type Part, sideBySide } from './side-by-side.ts'

const script = (name: string): Part => ({
  name,
  command: ['bun', 'run', '--no-orphans', '--silent', name],
})

const say = (line: string): void => {
  console.log(line)
}

function finish(failed: readonly string[]): void {
  if (failed.length === 0) return
  console.error(`\n✗ The gate failed: ${failed.join(', ')}. Each one's output is above.`)
  process.exit(1)
}

// First, and alone: it rewrites the files every other part reads.
finish(await sideBySide([script(Bun.argv.includes('--ci') ? 'format:check' : 'format')], say))
finish(
  await sideBySide(
    [
      ...Object.keys(pkg.scripts)
        .filter((name) => /^(?:lint|typecheck):/u.test(name))
        .map((name) => script(name)),
      script('deadcode'),
      script('docs:links'),
      { ...script('test'), tells: /^ *\d+ (?:pass|skip|todo)$/u },
    ],
    say,
  ),
)
