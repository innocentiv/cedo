import { expect, test } from 'bun:test'
import { join } from 'node:path'

const ROOT = join(import.meta.dir, '../../../..')

/** Bun's defaults: 64 MiB, two passes. OWASP asks 19 MiB and two passes of argon2id at least. */
const FULL_COST = '$argon2id$v=19$m=65536,t=2,p=1$'

/**
 * The suite hashes passwords at the least cost (`test/preload.ts`). The child below runs as the
 * server does, from the repository root, where a preload meant for tests would reach it if anything
 * could: what an instance stores must be at full cost, and so must the decoy, or a sign-in's time
 * would say which usernames exist.
 */
test('outside the suite, a password and the decoy are hashed at full cost', async () => {
  const child = Bun.spawn(['bun', 'run', 'apps/api/src/lib/password.probe.ts'], {
    cwd: ROOT,
    env: { ...process.env, NODE_ENV: 'production' },
    stdout: 'pipe',
    stderr: 'pipe',
  })
  const [code, stdout, stderr] = await Promise.all([
    child.exited,
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ])
  expect(stderr).toBe('')
  const hashes = stdout.trim().split('\n')
  expect(hashes.map((hash) => hash.slice(0, FULL_COST.length))).toEqual([FULL_COST, FULL_COST])
  expect(code).toBe(0)
})

/** The other half: without it the suite is quietly twice as slow, and nothing says so. */
test('inside the suite, the least cost', async () => {
  expect(await Bun.password.hash('anything')).toStartWith('$argon2id$v=19$m=8,t=1,p=1$')
})
