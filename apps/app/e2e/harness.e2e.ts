import { afterAll, beforeAll, expect, test } from 'bun:test'
import {
  E2E_STARTUP_TIMEOUT_MS,
  E2E_TIMEOUT_MS,
  sharedApi,
  stopSharedApi,
  withApp,
} from './harness.ts'
import { auth, unique } from './screens/auth.ts'

/**
 * The harness, tested. Every other e2e test leans on one guarantee — "any console error fails the
 * run" — and a guarantee nobody has watched fail is the worst kind of green: delete the capture
 * shim, or stop a failed read from reaching the console, and every journey still passes while
 * proving nothing. See docs/adr/0017-webview-for-ui-verification.md.
 */

beforeAll(async () => {
  await sharedApi()
}, E2E_STARTUP_TIMEOUT_MS)

afterAll(async () => {
  await stopSharedApi()
})

test(
  'an uncaught exception in the page fails the run',
  async () => {
    // Thrown from a timer, so it is uncaught: only the capture shim can turn it into a console error.
    const run = withApp('harness-uncaught', async (page) => {
      await page.goto('/login')
      await page.evaluate(`setTimeout(() => { throw new Error('shim-probe') }, 0)`)
      await page.until(
        async () => page.errors.length,
        (n) => n > 0,
      )
    })
    await expect(run).rejects.toThrow('shim-probe')
  },
  E2E_TIMEOUT_MS,
)

test(
  'missing build output is a 404, never the app shell — as in the Caddyfile',
  async () => {
    await withApp('harness-missing-build-output', async (page) => {
      await page.goto('/login')
      const statuses = await page.evaluate(`(async () => {
        const status = async (path) => (await fetch(path)).status
        return JSON.stringify([
          await status('/_expo/static/js/web/gone-0000.js'),
          await status('/assets/gone-0000.png'),
          await status('/today'),
        ])
      })()`)
      // A route still gets the app; a stale script or image does not.
      expect(JSON.parse(String(statuses))).toEqual([404, 404, 200])
    })
  },
  E2E_TIMEOUT_MS,
)

test(
  'leaving a page waits for what it is still reading',
  async () => {
    // Navigating aborts a request in flight, and the shim reports it: a run failed for nothing the
    // app did. The answer is held well past the quiet asked for, so only the count can say wait.
    await withApp('harness-leaves-quietly', async (page) => {
      await page.goto('/login')
      let left: Promise<void> | undefined
      await page.holdingNextAnswer(/health/u, async () => {
        await page.evaluate(`void fetch('/api/health').then((r) => r.text())`)
        left = page.goto('/register')
        await Bun.sleep(400)
      })
      await left
      expect(page.errors).toEqual([])
    })
  },
  E2E_TIMEOUT_MS,
)

test(
  'a page busy with an answer is not quiet yet',
  async () => {
    // Nothing is in flight while an answer is rendered, and the read that render makes is still to
    // come: a wait that only counted requests left the page then, and aborted it.
    await withApp('harness-busy-is-not-quiet', async (page) => {
      await page.goto('/login')
      let left: Promise<void> | undefined
      await page.holdingNextAnswer(/instance$/u, async () => {
        await page.evaluate(`void fetch('/api/health').then(() => {
          const answered = performance.now()
          while (performance.now() - answered < 150);
          setTimeout(() => { void fetch('/api/instance').then((r) => r.text()) }, 10)
        })`)
        left = page.goto('/register')
        await Bun.sleep(500)
      })
      await left
      expect(page.errors).toEqual([])
    })
  },
  E2E_TIMEOUT_MS,
)

test(
  'a read that fails fails the run, though the screen only shows a notice',
  async () => {
    // A screen renders a failed query as an inline notice, and TanStack Query logs nothing, so the
    // route sweep used to pass over a screen whose every request was failing.
    const run = withApp('harness-failed-read', async (page) => {
      await auth(page).register(unique('probe'))
      await page.goto(`/exercises/${crypto.randomUUID()}`)
      await page.until(
        async () => page.errors.length,
        (n) => n > 0,
      )
    })
    await expect(run).rejects.toThrow('No such exercise')
  },
  E2E_TIMEOUT_MS,
)
