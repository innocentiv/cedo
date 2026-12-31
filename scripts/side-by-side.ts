/** A part of a run: a name to report it by, and the command that is it. */
export interface Part {
  readonly name: string
  readonly command: readonly string[]
}

const took = (since: number): string =>
  `${Math.round(performance.now() - since).toLocaleString('en')} ms`

/**
 * Runs every part at once, and says each as it ends: a line for one that passed, with the last thing
 * it said; all it said for one that failed. None is stopped by another's failure, so one run tells
 * everything there is to fix. Returns the names of those that failed.
 */
export async function sideBySide(
  parts: readonly Part[],
  say: (line: string) => void,
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<string[]> {
  const started = performance.now()
  const failed = await Promise.all(
    parts.map(async ({ name, command }) => {
      const child = Bun.spawn([...command], { stdout: 'pipe', stderr: 'pipe', env: { ...env } })
      const [stdout, stderr, code] = await Promise.all([
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
        child.exited,
      ])
      if (code === 0) {
        const last = stdout.trim().split('\n').at(-1) ?? ''
        say(`✓ ${name} ${took(started)}${last === '' ? '' : `  ${last}`}`)
        return []
      }
      say(`\n✗ ${name} ${took(started)}, exit ${String(code)}\n${stdout}${stderr}`)
      return [name]
    }),
  )
  return failed.flat()
}
