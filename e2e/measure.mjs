// Measures one screen on three phones: sideways scroll, axe, tap targets, field text size,
// whether the main action can be reached without scrolling, and the names other checks use.
// A screen is a file in e2e/screens/:
//
//   route    where it opens
//   ready    (page) => ...       leaves the screen as a person first sees it, once it is ready
//   main     (page) => locator   its main action (leave out when it has none)
//   names    [[what, page => locator, least, most, { before, after }]]
//   beforeNames (page) => ...   opens what the names sit behind
//   parts    [[name, (page) => ...]]   more states to measure, each from a fresh page
//   target   smallest tap target in px (44 when left out)
//   extra    (page, line, height) => ...   anything else, on the first screen, unscrolled
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export const PHONES = [[390, 664], [360, 640], [430, 739]]
const axeSrc = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8')

async function overflow(page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
}
async function axeCheck(page) {
  await page.evaluate(axeSrc)
  return page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'] }))
    .violations.map(v => `${v.id}(${v.nodes.length}) ${v.nodes[0].target.join(' ')}`))
}
async function smallTargets(page, min) {
  return page.evaluate(min => {
    const out = []
    const sel = 'a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab], [role=checkbox], [role=switch]'
    for (const el of document.querySelectorAll(sel)) {
      if (el.closest('[inert], [hidden]') || (el.disabled)) continue
      const cs = getComputedStyle(el)
      if (cs.visibility === 'hidden' || cs.display === 'none') continue
      let box = el
      // a visually hidden checkbox or radio is operated through its label
      if (el.matches('input[type=checkbox], input[type=radio], input[type=file]')) {
        const r0 = el.getBoundingClientRect()
        if (r0.width < 2 || r0.height < 2 || cs.opacity === '0' || cs.position === 'absolute') box = el.closest('label') ?? el
      }
      const r = box.getBoundingClientRect()
      if (r.width === 0 && r.height === 0) continue
      if (r.right < 0 || r.bottom < 0) continue
      if (r.width < min - 0.5 || r.height < min - 0.5) {
        const name = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('name') || '').trim().slice(0, 24)
        out.push(`${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : ''} "${name}" ${Math.round(r.width)}x${Math.round(r.height)}`)
      }
    }
    return out
  }, min)
}
async function smallInputs(page) {
  return page.evaluate(() => {
    const out = []
    for (const el of document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]), select, textarea')) {
      const cs = getComputedStyle(el)
      if (cs.display === 'none' || cs.visibility === 'hidden') continue
      const fs = parseFloat(cs.fontSize)
      if (fs < 16) out.push(`${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.name || el.type || '').slice(0, 24)}" ${fs}px`)
    }
    return out
  })
}

/** Why the main action can't be tapped as the screen first opens; empty when it can. */
async function reachProblems(page, main, w, h) {
  const el = main(page).first()
  if (!(await el.count())) return ['main action not found']
  const r = await el.evaluate(el => {
    const b = el.getBoundingClientRect()
    const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)
    return { left: b.left, top: b.top, right: b.right, bottom: b.bottom, empty: !b.width || !b.height, cover: hit && !el.contains(hit) ? hit.outerHTML.slice(0, 60) : '' }
  })
  if (r.empty) return ['main action is not rendered']
  const why = []
  if (r.bottom > h + 0.5) why.push(`ends ${Math.round(r.bottom - h)}px below the screen`)
  if (r.top < -0.5) why.push(`starts ${Math.round(-r.top)}px above the screen`)
  if (r.left < -0.5 || r.right > w + 0.5) why.push(`off the side (${Math.round(r.left)} to ${Math.round(r.right)}px of ${w}px)`)
  if (r.cover && !why.length) why.push(`covered by ${r.cover}`)
  return why
}

export async function measure(browser, base, screen, { line, shotsDir, name, watched }) {
  if (shotsDir) mkdirSync(shotsDir, { recursive: true })
  const min = screen.target ?? 44
  await Promise.all(PHONES.map(async ([w, h]) => {
    const size = `${w}x${h}`
    const context = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, colorScheme: 'dark', reducedMotion: 'reduce' })
    await watched.follow(context)
    const open = async () => {
      const page = await context.newPage()
      page.setDefaultTimeout(15_000)
      await page.goto(base + screen.route)
      await screen.ready(page)
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(400)
      return page
    }
    const look = async (page, part) => {
      const tag = `${part ? `${part} ` : ''}@${size}`
      const over = await overflow(page)
      line(`no sideways scroll ${tag}`, over <= 0, over > 0 ? `${over}px` : '')
      const ax = await axeCheck(page)
      line(`accessibility ${tag}`, !ax.length, ax.join('; '))
      const small = await smallTargets(page, min)
      line(`tap targets of ${min}px ${tag}`, !small.length, small.length ? `${small.length}: ${small.slice(0, 6).join('; ')}` : '')
      const inputs = await smallInputs(page)
      line(`fields of 16px ${tag}`, !inputs.length, inputs.slice(0, 6).join('; '))
      if (shotsDir) await page.screenshot({ path: join(shotsDir, `${name}${part ? `-${part}` : ''}-${w}.png`) })
    }
    const step = async (what, run) => { try { await run() } catch (e) { line(`${what} @${size}`, false, e.message.split('\n')[0]) } }

    await step('opens', async () => {
      const page = await open()
      if (screen.main) { const why = await reachProblems(page, screen.main, w, h); line(`main action in reach @${size}`, !why.length, why.join('; ')) }
      if (screen.extra) await screen.extra(page, (what, ...rest) => line(`${what} @${size}`, ...rest), h)
      await look(page)
      if (w !== PHONES[0][0]) return
      await screen.beforeNames?.(page)
      for (const [what, find, least, most, around] of screen.names ?? []) {
        await around?.before?.(page)
        const n = await find(page).count()
        await around?.after?.(page)
        line(`has ${what}`, n >= least && n <= most, `found ${n}`)
      }
      await page.evaluate(() => { document.documentElement.style.fontSize = '200%' })
      await page.waitForTimeout(200)
      const over = await overflow(page)
      line('no sideways scroll with text at 200%', over <= 0, over > 0 ? `${over}px` : '')
    })
    for (const [part, go] of screen.parts ?? []) await step(part, async () => {
      const page = await open()
      await go(page)
      await page.waitForTimeout(400)
      await look(page, part)
    })
    await context.close()
  }))
}
