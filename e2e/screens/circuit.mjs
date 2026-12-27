import { gear, press, tabs } from './shared.mjs'
import { atAGlance, atAGlanceThroughout, openOn, start } from './stretch.mjs'

export default {
  route: '/icon-192.png',
  ready: page => openOn(page, 'circuit'),
  main: page => page.locator('.td-start'),
  parts: [
    ['time', page => press(page, /^Time:/)],
    ['gear', page => press(page, /^Gear:/)],
    ['runner', async page => {
      await start(page)
      await atAGlance(page)
      await press(page, 'Skip lead-in')
      await page.getByRole('timer', { name: /^Work,/ }).waitFor()
      await atAGlance(page)
    }],
    ['large-text', async page => {
      await start(page)
      await page.evaluate(() => { document.documentElement.style.fontSize = '200%' })
      await atAGlanceThroughout(page)
    }],
    ['finished',async page => {
      await start(page)
      await press(page, 'Skip lead-in')
      await page.clock.fastForward(100_000)
      await page.getByRole('timer', { name: /^Rest,/ }).waitFor()
      await press(page, 'Finish')
      await press(page, 'Discard circuit')
    }],
  ],
  names: [
    ['button /Start circuit/', p => p.getByRole('button', { name: /Start circuit/ }), 1, 1],
    ...tabs, gear,
  ],
}
