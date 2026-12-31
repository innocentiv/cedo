/**
 * `bun run check` — the gate. Formats, then runs every other part side by side, since none reads what
 * another writes: the tests are most of the time, and the rest costs nothing beside them.
 *
 * `--ci` (`bun run check:ci`) verifies the formatting and writes nothing.
 *
 * Each part is a script of its own in package.json, to run alone while fixing it.
 */
import { type Part, sideBySide } from './side-by-side.ts'

const script = (name: string): Part => ({ name, command: ['bun', 'run', '--silent', name] })

/**
 * Bun loaded `.env` into this process, NODE_ENV=development included, and a child would take it as
 * the shell's own (`scripts/setup.ts`). Each loads `.env` itself.
 */
const { NODE_ENV: _loadedFromDotEnv, ...env } = process.env

const say = (line: string): void => {
  console.log(line)
}

function finish(failed: readonly string[]): void {
  if (failed.length === 0) return
  console.error(`\n✗ The gate failed: ${failed.join(', ')}. Each one's output is above.`)
  process.exit(1)
}

// First, and alone: it rewrites the files every other part reads.
finish(await sideBySide([script(Bun.argv.includes('--ci') ? 'format:check' : 'format')], say, env))
finish(
  await sideBySide(
    [
      'lint:server',
      'lint:app',
      'typecheck:server',
      'typecheck:app',
      'deadcode',
      'docs:links',
      'test',
    ].map((name) => script(name)),
    say,
    env,
  ),
)
