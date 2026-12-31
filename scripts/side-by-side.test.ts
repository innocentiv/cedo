import { expect, test } from 'bun:test'
import { type Part, sideBySide } from './side-by-side.ts'

/** The gate's runner (`check.ts`): what it must never do is lose a failure. */

const part = (name: string, script: string): Part => ({ name, command: ['bun', '-e', script] })

async function run(...parts: Part[]): Promise<{ failed: string[]; said: string }> {
  const lines: string[] = []
  const failed = await sideBySide(parts, (line) => {
    lines.push(line)
  })
  return { failed, said: lines.join('\n') }
}

test('every part that fails is named, with all it said, whatever passed beside it', async () => {
  const { failed, said } = await run(
    part('passes', `console.log('fine')`),
    part('fails', `console.log('on stdout'); console.error('on stderr'); process.exit(3)`),
    part('fails too', `await Bun.sleep(200); throw new Error('late')`),
  )
  expect(failed).toEqual(['fails', 'fails too'])
  expect(said).toMatch(/✗ fails [\d,]+ ms, exit 3\non stdout\non stderr/u)
  expect(said).toContain('late')
})

test('a part killed by a signal has failed', async () => {
  const { failed } = await run(
    part('killed', `process.kill(process.pid, 'SIGKILL'); await Bun.sleep(5000)`),
  )
  expect(failed).toEqual(['killed'])
})

test('what a part tells is said though it passed: a test skipped is not missed', async () => {
  const { said } = await run({
    ...part('tests', `console.error(' 12 pass\\n 3 skip\\nnoise'); console.log('covered')`),
    tells: /^ *\d+ (?:pass|skip)$/u,
  })
  expect(said).toMatch(/^✓ tests [\d,]+ ms {2}12 pass, 3 skip, covered$/u)
})

test('one that passed is a line, with the last thing it said', async () => {
  const { failed, said } = await run(
    part('passes', `console.log('noise'); console.log('12 files')`),
  )
  expect(failed).toEqual([])
  expect(said).toMatch(/^✓ passes [\d,]+ ms {2}12 files$/u)
})

/** Each waits for the other's word, so neither would end were they run in turn. */
test('they run at the same time', async () => {
  const server = Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    fetch: async () => {
      arrived += 1
      if (arrived === 2) both.resolve()
      await both.promise
      return new Response('both')
    },
  })
  const both = Promise.withResolvers<void>()
  let arrived = 0
  const meet = `console.log(await (await fetch('${server.url.href}')).text())`
  try {
    const { failed } = await run(part('one', meet), part('other', meet))
    expect(failed).toEqual([])
  } finally {
    await server.stop(true)
  }
})
