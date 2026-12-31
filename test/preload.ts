import { setDefaultTimeout } from 'bun:test'

/**
 * Loaded before every test file of a `bun test` started at the repository root (bunfig.toml, which
 * Bun reads only from the working directory): the suite runs as NODE_ENV=test. A run started
 * anywhere else is caught by `makeApi` in apps/api/src/test/harness.ts, which refuses without it.
 *
 * Bun sets it only when nothing has. A shell that exported NODE_ENV, or a parent process that loaded
 * `.env` (NODE_ENV=development) and passed its environment on, would otherwise send the suite —
 * which truncates every table — to the development database: `apps/api/src/env.ts` picks
 * DATABASE_URL over TEST_DATABASE_URL by NODE_ENV alone. That wiped a dev database once (#73).
 */
process.env['NODE_ENV'] = 'test'

/**
 * How long a test may take before it is called stuck. Most take milliseconds, but Bun's five seconds
 * ran out on a machine busy with something else, and the test cut short left a transaction open that
 * deadlocked the next one's truncate: seven failures, none of them real.
 */
const STUCK_MS = 30_000
setDefaultTimeout(STUCK_MS)

/**
 * Passwords hashed at argon2id's least cost, for tests only. Nearly every test signs people up, over
 * a thousand hashes a run, and at full cost they were 70% of the suite's CPU. The least cost is still
 * argon2id, and its parameters travel in the hash, so everything around it runs as in production.
 *
 * Here and not in the API's code, which has no weaker mode to reach by a wrong environment variable:
 * `password.test.ts` holds that what the server runs hashes at full cost.
 */
const LEAST_COST = { algorithm: 'argon2id', memoryCost: 8, timeCost: 1 } as const
const hashAtCost = Bun.password.hash.bind(Bun.password)
Bun.password.hash = async (password, algorithm = LEAST_COST) =>
  await hashAtCost(password, algorithm)
