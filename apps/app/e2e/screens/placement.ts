import type { Page } from '../harness.ts'

/**
 * Where an exercise or a plan is — which group, under its name — its pin, and Transfer to group, under
 * the test id `prefix`, its pin under `pin`. In the head of its page (an exercise's); or, given
 * `menu`, in the menu that button opens (a plan's, #26), the transfer's choice shown at once.
 */
export const placement = (
  page: Page,
  prefix: string,
  pin: string,
  menu?: { readonly button: string; readonly sheet: string },
) => {
  const owner = async (): Promise<string | null> => {
    await page.waitFor(`${prefix}-owner`)
    return await page.text(`${prefix}-owner`)
  }
  const openMenu = async (): Promise<void> => {
    if (menu === undefined || (await page.shown(menu.sheet))) return
    await page.click(`[data-testid="${menu.button}"]`)
    await page.waitFor(menu.sheet)
  }
  const closeMenu = async (): Promise<void> => {
    if (menu === undefined || !(await page.shown(menu.sheet))) return
    await page.click(`[data-testid="${menu.sheet}-close"]`)
    await page.until(
      async () => await page.shown(menu.sheet),
      (open) => !open,
    )
  }
  /** Opens the choice, once it is shown: each group offered, by its button's title and test id. */
  const offered = async (): Promise<{ title: string; id: string }[]> => {
    if (menu === undefined) await page.click(`[data-testid="${prefix}"]`)
    else await openMenu()
    await page.waitFor(`${prefix}-targets`)
    const buttons = await page.evaluate(
      `[...document.querySelectorAll('[data-testid^="${prefix}-to-"]:not([data-testid$="-error"])')].map((e) => ({ title: e.innerText.trim(), id: e.dataset.testid }))`,
    )
    return Array.isArray(buttons) ? (buttons as { title: string; id: string }[]) : []
  }
  const choose = async (group: string): Promise<void> => {
    const choices = await offered()
    const chosen = choices.find((c) => c.title === `Transfer to ${group}`)
    if (chosen === undefined) {
      throw new Error(
        `Transfer to ${group} is not offered: ${choices.map((c) => c.title).join(', ')}`,
      )
    }
    // Asked twice: every transfer has a shared group on one side.
    await page.click(`[data-testid="${chosen.id}"]`)
    await page.click(`[data-testid="${chosen.id}-confirm"]`)
  }
  /** What a tap on the pin would do, as it says it: "Pin", or "Unpin" once pinned. */
  const pinSays = async (): Promise<unknown> =>
    await page.evaluate(
      `(e => e.getAttribute('aria-label') ?? e.innerText.trim())(document.querySelector('[data-testid="${pin}"]'))`,
    )
  return {
    /** "In Squad", or "In your personal group". */
    owner,
    /** Pins it, and waits until the star says it is pinned. */
    pin: async (): Promise<void> => {
      await openMenu()
      await page.click(`[data-testid="${pin}"]`)
      await page.until(pinSays, (says) => says === 'Unpin')
      await closeMenu()
    },
    /** Whether Transfer to group is offered at all — once the screen says where it is. */
    canTransfer: async (): Promise<boolean> => {
      await owner()
      if (menu === undefined) return await page.exists(prefix)
      await openMenu()
      const offers = await page.exists(`${prefix}-targets`)
      await closeMenu()
      return offers
    },
    /** The groups offered to transfer it into, by name — then the choice is closed again. */
    targets: async (): Promise<string[]> => {
      const choices = await offered()
      await page.click(`[data-testid="${prefix}-cancel"]`)
      return choices.map((c) => c.title.replace(/^Transfer to /u, ''))
    },
    /** Transfers it into `group`, and waits until it says it is there. */
    transferTo: async (group: string): Promise<void> => {
      await choose(group)
      await page.until(owner, (said) => said === `In ${group}`)
    },
    /** Tries to transfer it into `group`, and returns what it was refused for. */
    transferRefused: async (group: string): Promise<string | null> => {
      await choose(group)
      await page.waitFor(`${prefix}-error`)
      const refused = await page.text(`${prefix}-error`)
      await closeMenu()
      return refused
    },
  }
}
