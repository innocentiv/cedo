import type { Page } from '../harness.ts'

/** The tabs of the dock and the sidebar. Settings is not one: see `tab`. */
const TABS = ['today', 'workouts', 'exercises', 'progress', 'athletes'] as const
type Tab = (typeof TABS)[number] | 'settings'

/** More Backs than any screen is deep: a walk that needs them is lost, and says so. */
const DEEPEST = 6

/**
 * Presses the Back of the screen in front — a stack keeps the screens behind it mounted, each with
 * its own — once it is there, and waits for the screen behind.
 */
const back = async (page: Page): Promise<void> => {
  const before = String(await page.evaluate('location.pathname'))
  // The button: an area's tile is labelled with its name, and one area is the back.
  const backs = `[...document.querySelectorAll('[aria-label="Back"][role="button"]')].filter((e) => e.offsetParent != null)`
  await page.until(
    async () => Number(await page.evaluate(`${backs}.length`)),
    (shown) => shown > 0,
  )
  await page.evaluate(`${backs}.at(-1).click()`)
  await page.until(
    async () => String(await page.evaluate('location.pathname')),
    (now) => now !== before,
  )
}

/**
 * Back to where the tabs are. A phone's dock is on the top of each tab only: a pushed screen has its
 * Back instead, and a session has the app to itself (#24) — so this backs out, as an athlete would.
 * A wider screen's sidebar is everywhere but the session running.
 */
const toTabs = async (page: Page): Promise<void> => {
  for (let step = 0; !(await page.shown('nav-today')); step++) {
    if (step === DEEPEST) throw new Error(`No tabs after ${DEEPEST} Backs`)
    // oxlint-disable-next-line no-await-in-loop -- each Back follows the last.
    await back(page)
  }
}

/** The start button, from wherever the tabs are. */
const startButton = async (page: Page): Promise<string> => {
  await toTabs(page)
  await page.waitFor('shell-start')
  return String(
    await page.evaluate(
      `document.querySelector('[data-testid="shell-start"]')?.getAttribute('aria-label') ?? ''`,
    ),
  )
}

/**
 * The dock on a phone and the sidebar on a wider screen, and the screen each tab opens on. Settings
 * is in Today's header on a phone, at the sidebar's foot on a wider screen. Each backs out of a
 * pushed screen first, as an athlete reaches the tabs.
 */
export const nav = (page: Page) => ({
  tab: async (tab: Tab): Promise<void> => {
    await toTabs(page)
    if (tab === 'settings' && !(await page.shown('nav-settings'))) {
      await page.click('[data-testid="nav-today"]')
      await page.waitFor('today-settings')
      await page.click('[data-testid="today-settings"]')
      return
    }
    await page.click(`[data-testid="nav-${tab}"]`)
  },
  /** The tabs offered, in order — Athletes only to a coach (#30). */
  offered: async (): Promise<Tab[]> => {
    await toTabs(page)
    const shown: Tab[] = []
    for (const tab of TABS) {
      // oxlint-disable-next-line no-await-in-loop -- the WebView answers one evaluate at a time.
      if (await page.shown(`nav-${tab}`)) shown.push(tab)
    }
    return shown
  },
  /** Presses the start button: the next day, or the session running. */
  start: async (): Promise<void> => {
    await startButton(page)
    await page.click('[data-testid="shell-start"]')
  },
  /** What the start button says it does — "Start Lower A", "Resume Lower A" — read, not pressed. */
  startSays: async (): Promise<string> => await startButton(page),
  /** Back to the session left open, by the start button once it says Resume. */
  resume: async (): Promise<void> => {
    await page.until(
      async () => await startButton(page),
      (said) => said.startsWith('Resume'),
    )
    await page.click('[data-testid="shell-start"]')
  },
  onToday: async (): Promise<void> => {
    await page.waitFor('today-screen')
  },
  /** Whether the app fell back to its error boundary. */
  crashed: async (): Promise<boolean> => await page.exists('error-boundary'),
})
