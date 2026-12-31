import { childEnv } from './child-env.ts'

/** A part of a run: a name to report it by, and the command that is it. */
export interface Part {
  readonly name: string
  readonly command: readonly string[]
  /** Lines worth saying though it passed: how many tests ran, and how many were skipped. */
  readonly tells?: RegExp
}

const took = (since: number): string =>
  `${Math.round(performance.now() - since).toLocaleString('en')} ms`

/**
 * Runs every part at once, and says each as it ends: a line for one that passed, with what it
 * `tells` and the last thing it said; all it said for one that failed. None is stopped by another's failure, so one run tells
 * everything there is to fix. Returns the names of those that failed.
 */
export async function sideBySide(
  parts: readonly Part[],
  say: (line: string) => void,
): Promise<string[]> {
  const started = performance.now()
  const failed = await Promise.all(
    parts.map(async ({ name, command, tells }) => {
      const child = Bun.spawn([...command], {
        stdout: 'pipe',
        stderr: 'pipe',
        env: { ...childEnv },
      })
      const [stdout, stderr, code] = await Promise.all([
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
        child.exited,
      ])
      if (code === 0) {
        const told = `${stdout}\n${stderr}`.split('\n').filter((line) => tells?.test(line) === true)
        const last = stdout.trim().split('\n').at(-1) ?? ''
        const said = [...told, last].map((line) => line.trim()).filter((line) => line !== '')
        say(`✓ ${name} ${took(started)}${said.length === 0 ? '' : `  ${said.join(', ')}`}`)
        return []
      }
      say(`\n✗ ${name} ${took(started)}, exit ${String(code)}\n${stdout}${stderr}`)
      return [name]
    }),
  )
  return failed.flat()
}
