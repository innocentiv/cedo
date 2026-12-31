import { burnTime, hashPassword, verifyPassword } from './password.ts'

/**
 * Run only by `password.test.ts`, with `bun run` as the server is, so without the suite's preload:
 * prints every hash this module makes, one a line — a password's, and the decoy a missing user's
 * sign-in is timed against, which nothing else shows.
 */
const hash = Bun.password.hash.bind(Bun.password)
Bun.password.hash = async (...asked) => {
  const made = await hash(...asked)
  console.log(made)
  return made
}

const kept = await hashPassword('correct horse battery staple')
if (!(await verifyPassword('correct horse battery staple', kept))) process.exit(1)
await burnTime('correct horse battery staple')
