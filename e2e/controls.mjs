// Finds buttons, links and fields nobody tries. While an area runs, this notes every control a
// person could see and every one that was really used. An area that says `export const complete
// = true` fails for each control it saw and never used.
//
// Names that differ only by a number or an exercise count as one ("Complete set 2", "Swap Bench
// Press"). For other look-alikes an area exports `same`, a list of patterns: using one control
// that matches a pattern covers the others that match it.

/** Runs in the page. Tells `__control(kind, name)` what is seen and what is used. */
function watch() {
  const CONTROLS = 'button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [role=switch], [role=tab], [role=slider], [contenteditable=true]'
  const text = el => (el?.textContent ?? '').replace(/\s+/g, ' ').trim()
  const nameOf = el => {
    const by = el.getAttribute('aria-labelledby')?.split(/\s+/).map(id => text(document.getElementById(id))).join(' ')
    const name = el.getAttribute('aria-label') || by || text(el.labels?.[0]) || (el.matches('select, input, textarea') ? '' : text(el)) || el.placeholder || el.title
    return `${el.type === 'file' ? 'file' : el.tagName.toLowerCase()} "${(name || `no name: ${el.outerHTML.slice(0, 60)}`).slice(0, 80)}"`
  }
  const shared = el => !!el.closest('nav[aria-label="Main"], .gear')
  const sent = new Set()
  const tell = (kind, el) => {
    const key = `${kind} ${nameOf(el)}`
    if (sent.has(key)) return
    sent.add(key)
    window.__control(kind, nameOf(el), shared(el))
  }
  // The demo opens on setup for a moment, until its data is in.
  const ready = () => !/[?&]demo/.test(location.search) || !!localStorage.getItem('workstep-v1')
  const look = () => { if (ready()) for (const el of document.querySelectorAll(CONTROLS)) if (!el.disabled && (el.type === 'file' || el.checkVisibility({ visibilityProperty: true }))) tell('seen', el) }
  const used = e => {
    const start = e.target instanceof Element ? e.target : null
    const el = start?.closest(CONTROLS) ?? start?.closest('label')?.control
    if (el) { tell('seen', el); tell('used', el) }
    look()
  }
  addEventListener('click', used, true)
  addEventListener('input', used, true)
  setInterval(look, 200)
}

export function controls(exerciseNames) {
  const names = [...exerciseNames].sort((a, b) => b.length - a.length)
  const plain = name => {
    for (const n of names) if (name.includes(n)) { name = name.replace(n, '*'); break }
    return name.replace(/\d+([.,:–-]\d+)*/g, '#')
  }
  const seen = new Map(), used = new Set()
  return {
    async follow(context) {
      await context.exposeBinding('__control', (_source, kind, name, shared) => {
        const key = plain(name)
        if (kind === 'used') used.add(key)
        else if (!seen.has(key)) seen.set(key, shared)
      })
      await context.addInitScript(watch)
    },
    /** What was seen and never used. The tab bar and the gear are on every screen, so only the shell area answers for them. */
    unused(area, same = []) {
      const covered = same.filter(p => [...used].some(u => p.test(u)))
      return [...seen].filter(([key, shared]) => !used.has(key) && (!shared || area === 'shell') && !covered.some(p => p.test(key))).map(([key]) => key)
    },
  }
}
