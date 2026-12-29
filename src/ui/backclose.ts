/* The phone's Back closes an open sheet. Opening one adds a history entry; Back leaves it, and
   closing the sheet any other way steps back off it. One sheet at a time, so one entry. */

let closer: (() => void) | null = null
/** Our own `history.back()` is in flight: it is asynchronous, so nothing is pushed until it lands. */
let leaving = false
let listening = false

const onEntry = () => history.state?.sheet === true
const push = () => { if (!onEntry()) history.pushState({ ...history.state, sheet: true }, '') }

function onPop() {
  if (leaving) {
    leaving = false
    if (closer) push() // a sheet opened while we were stepping back
  } else if (closer && !onEntry()) {
    const close = closer
    closer = null
    close()
  }
}

/** Call when a sheet opens, with what closes it; call the result when it closes. */
export function closeOnBack(close: () => void): () => void {
  if (!listening) { window.addEventListener('popstate', onPop); listening = true }
  closer = close
  if (!leaving) push()
  return () => {
    if (closer !== close) return // Back already closed it
    closer = null
    // Wait a tick: a sheet that opens straight away reuses the entry.
    queueMicrotask(() => {
      if (closer || leaving || !onEntry()) return
      leaving = true
      history.back()
    })
  }
}
