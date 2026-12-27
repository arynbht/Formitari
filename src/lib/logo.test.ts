import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (path: string) => readFileSync(path, 'utf8')
const paths = (text: string) => text.match(/M[\d.,]+ C[\d., C]+Z/g) ?? []

describe('the logo', () => {
  it('is the same drawing in the app and on the browser tab', () => {
    const icon = paths(read('public/favicon.svg'))
    expect(icon).toHaveLength(3)
    expect(paths(read('src/ui/Logo.tsx'))).toEqual(icon)
  })

  it('has every icon the page and the manifest name, at the size they say', () => {
    const manifest = JSON.parse(read('public/manifest.webmanifest')) as { icons: { src: string; sizes: string }[] }
    const named = [...manifest.icons.map(i => [i.src, Number.parseInt(i.sizes)] as const), ['/favicon-32.png', 32] as const, ['/apple-touch-icon.png', 180] as const]
    for (const [src, size] of named) {
      const png = readFileSync(`public${src}`)
      expect([png.readUInt32BE(16), png.readUInt32BE(20)], src).toEqual([size, size])
    }
    for (const href of ['/favicon.svg', '/favicon-32.png', '/apple-touch-icon.png']) expect(read('index.html')).toContain(`href="${href}"`)
  })

  it('starts up on the colour of the app', () => {
    const room = /--deep: (#\w+)/.exec(read('src/ui/styles.css'))?.[1]
    const manifest = JSON.parse(read('public/manifest.webmanifest')) as Record<string, string>
    expect([manifest.background_color, manifest.theme_color]).toEqual([room, room])
    expect(read('index.html')).toContain(`name="theme-color" content="${room}"`)
    expect(read('public/favicon.svg')).toContain(`fill="${room}"`)
  })
})
