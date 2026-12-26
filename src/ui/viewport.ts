/* The on-screen keyboard covers fixed bars and CSS `dvh` does not shrink for it, so its height is
   worked out from `visualViewport` and published on the root as `--kb`. */

/** Under this, a gap is browser chrome or rounding, not a keyboard. */
const MIN_KEYBOARD = 100

export function keyboardHeight(windowHeight: number, viewportHeight: number, offsetTop: number, scale = 1): number {
  // A pinch zoom also shrinks the visual viewport; there is no keyboard to clear then.
  if (scale > 1.01) return 0
  return Math.max(0, Math.round(windowHeight - viewportHeight - offsetTop))
}

/** Keeps `--kb` on the root current, and marks the root `data-kb` while the keyboard is up. */
export function watchKeyboard(): void {
  const vv = window.visualViewport
  if (!vv) return
  const root = document.documentElement
  const update = () => {
    const kb = keyboardHeight(window.innerHeight, vv.height, vv.offsetTop, vv.scale)
    root.style.setProperty('--kb', `${kb}px`)
    root.toggleAttribute('data-kb', kb >= MIN_KEYBOARD)
  }
  vv.addEventListener('resize', update)
  vv.addEventListener('scroll', update)
  update()
}
