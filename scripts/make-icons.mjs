// Makes every PNG icon from public/favicon.svg, with the browser the checks use. Run: node scripts/make-icons.mjs
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { browserPath } from '../e2e/browser.mjs'

const svg = readFileSync('public/favicon.svg', 'utf8')
const ground = /<rect[^>]*fill="(#\w+)"/.exec(svg)[1]
const muscles = [...svg.matchAll(/<path d="[^"]+"\/>/g)].join('')
const fill = /<g fill="(#\w+)"/.exec(svg)[1]
// scale: how much of the square the mark takes. A phone can crop a maskable icon to a circle 80% wide.
const icons = [
  ['favicon-32', 32, { scale: 1.12, rounded: true }],
  ['icon-192', 192, { scale: 0.92, rounded: true }],
  ['icon-512', 512, { scale: 0.92, rounded: true }],
  ['icon-maskable-512', 512, { scale: 0.8 }],
  ['apple-touch-icon', 180, { scale: 0.88 }],
]
const browser = await chromium.launch({ executablePath: browserPath() })
const page = await browser.newPage()
for (const [name, size, { scale, rounded }] of icons) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<body style="margin:0"><svg style="display:block" width="${size}" height="${size}" viewBox="0 0 100 100"><rect width="100" height="100" rx="${rounded ? 22 : 0}" fill="${ground}"/><g fill="${fill}" transform="translate(50 50) scale(${scale}) translate(-53 -50)">${muscles}</g></svg>`)
  await page.screenshot({ path: `public/${name}.png`, omitBackground: true })
}
await browser.close()
console.log(`${icons.length} icons written`)
