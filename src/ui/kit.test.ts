import { readFileSync } from 'node:fs'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Card, dragCloses, MainButton, QuietButton, Row, State, Stepper } from './kit'

const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8')
const root = /:root \{([\s\S]*?)\n\}/.exec(css)![1]
const tokens = new Map([...root.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(m => [m[1], m[2].trim()]))

function hex(name: string): string {
  const value = tokens.get(name)
  const alias = /^var\((--[\w-]+)\)$/.exec(value ?? '')
  if (alias) return hex(alias[1])
  if (!/^#[0-9a-f]{6}$/i.test(value ?? '')) throw new Error(`${name} is not a colour: ${value}`)
  return value!
}
function luminance(colour: string) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(colour.slice(i, i + 2), 16) / 255).map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function contrast(a: string, b: string) {
  const [low, high] = [luminance(hex(a)), luminance(hex(b))].sort((x, y) => x - y)
  return (high + 0.05) / (low + 0.05)
}

/** Every surface, and the text colours that may be put on it. */
const ROOM = ['--deep', '--deep-2', '--float', '--float-press', '--skin']
const ON: [string[], string[]][] = [
  [ROOM, ['--text', '--text-2']],
  [['--muscle', '--skin-on', '--muscle-on'], ['--text']],
  [['--worked', '--worked-2'], ['--worked-ink']],
  [['--ok'], ['--ok-ink']],
  [['--ok-bg', '--warn-bg', '--bad-bg'], ['--text', '--text-2']],
  [['--deep', '--float', '--float-press'], ['--worked', '--ok', '--warn', '--bad']],
  [['--ok-bg'], ['--ok']], [['--warn-bg'], ['--warn']], [['--bad-bg'], ['--bad']],
]

describe('tokens', () => {
  it('has the colours DESIGN.md names', () => {
    const design = readFileSync(new URL('../../DESIGN.md', import.meta.url), 'utf8')
    const named = [...design.matchAll(/^\| `(--[\w-]+)` \| `(#[0-9a-f]{6})` \|/gm)]
    expect(named.length).toBeGreaterThan(10)
    for (const [, name, colour] of named) expect(`${name} ${hex(name)}`).toBe(`${name} ${colour}`)
  })
  it('keeps text at 4.5 to 1 on every surface', () => {
    const low = ON.flatMap(([surfaces, texts]) => surfaces.flatMap(s => texts.filter(t => contrast(t, s) < 4.5).map(t => `${t} on ${s} is ${contrast(t, s).toFixed(2)}`)))
    expect(low).toEqual([])
  })
  it('is dark only', () => {
    expect(css).toContain('color-scheme: dark')
    expect(css).not.toContain('prefers-color-scheme')
  })
})

describe('parts', () => {
  const nothing = () => {}
  it('draws the main button and the two quiet ones as buttons', () => {
    expect(renderToStaticMarkup(h(MainButton, null, 'Start'))).toBe('<button type="button" class="btn primary">Start</button>')
    expect(renderToStaticMarkup(h(QuietButton, null, 'Skip'))).toContain('class="btn quiet"')
    expect(renderToStaticMarkup(h(QuietButton, { float: true }, 'Skip'))).toContain('class="btn"')
  })
  it('makes a row a button only when it does something', () => {
    expect(renderToStaticMarkup(h(Row, { name: 'Back Squat', meta: '5 × 4' }))).not.toContain('<button')
    expect(renderToStaticMarkup(h(Row, { name: 'Back Squat', onClick: nothing }))).toMatch(/^<button type="button".*Back Squat/)
  })
  it('puts what is inside a card on it', () => {
    expect(renderToStaticMarkup(h(Card, null, 'Deload week'))).toContain('Deload week')
  })
  it('names the stepper’s field and buttons, and stops at its limits', () => {
    const html = renderToStaticMarkup(h(Stepper, { label: 'Reps', value: 1, unit: 'reps', min: 1, onChange: nothing }))
    expect(html).toContain('aria-label="Reps"')
    expect(html).toMatch(/aria-label="Less reps" disabled=""/)
    expect(html).toContain('aria-label="More reps"')
    expect(html).not.toMatch(/aria-label="More reps" disabled/)
  })
  it('announces an error as an alert, and loading and done as status', () => {
    const role = (kind: 'empty' | 'loading' | 'error' | 'done') => /role="(\w+)"/.exec(renderToStaticMarkup(h(State, { kind, title: 'A short sentence' })))?.[1]
    expect([role('empty'), role('loading'), role('error'), role('done')]).toEqual([undefined, 'status', 'alert', 'status'])
  })
})

describe('dragging a sheet down', () => {
  it('closes when pulled far or flicked, and springs back otherwise', () => {
    expect(dragCloses(120, 800)).toBe(true)
    expect(dragCloses(40, 60)).toBe(true)
    expect(dragCloses(60, 800)).toBe(false)
    expect(dragCloses(10, 10)).toBe(false)
    expect(dragCloses(-200, 100)).toBe(false)
  })
})
