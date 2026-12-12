import type { Page } from '../harness.ts'

type Tab = 'today' | 'workouts' | 'exercises' | 'progress' | 'athletes' | 'settings'

/**
 * Presses the Back of the screen in front — a stack keeps the screens behind it mounted, each with
 * its own — and waits for the screen behind.
 */
const back = async (page: Page): Promise<void> => {
  const before = String(await page.evaluate('location.pathname'))
  await page.evaluate(
    `[...document.querySelectorAll('[aria-label="Back"]')].filter((e) => e.offsetParent != null).at(-1)?.click()`,
  )
  await page.until(
    async () => String(await page.evaluate('location.pathname')),
    (now) => now !== before,
  )
}

/**
 * Back to where the tabs are. A phone's dock is on the top of each tab only: a pushed screen has its
 * Back instead, and a session has the app to itself (#24) — so this backs out, as an athlete would.
 * A wider screen's sidebar is everywhere but the session.
 */
const toTabs = async (page: Page): Promise<void> => {
  for (let step = 0; step < 6 && !(await page.shown('nav-today')); step++) await back(page)
}

/**
 * The dock on a phone and the sidebar on a wider screen, and the screen each tab opens on. Settings
 * is in Today's header on a phone, at the sidebar's foot on a wider screen. A tab keeps its stack.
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
  /** Whether a tab is offered — Athletes is, only to a coach (#30). */
  offered: async (tab: Tab): Promise<boolean> => await page.shown(`nav-${tab}`),
  /**
   * The start button, from wherever the tabs are: the next day, or the session already running —
   * it says which aloud.
   */
  start: async (): Promise<void> => {
    await toTabs(page)
    await page.click('[data-testid="shell-start"]')
  },
  /** What the start button says it does — "Start Lower A", "Resume Lower A" — read, not pressed. */
  startSays: async (): Promise<string> => {
    await toTabs(page)
    await page.waitFor('shell-start')
    return String(
      await page.evaluate(
        `document.querySelector('[data-testid="shell-start"]')?.getAttribute('aria-label') ?? ''`,
      ),
    )
  },
  onToday: async (): Promise<void> => {
    await page.waitFor('today-screen')
  },
  /** Whether the app fell back to its error boundary. */
  crashed: async (): Promise<boolean> => await page.exists('error-boundary'),
})
