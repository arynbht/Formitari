// Finds a browser that is already on this machine. CHECK_BROWSER names one by hand.
import { existsSync } from 'node:fs'

const PLACES = {
  win32: [
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
  ],
  darwin: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'],
  linux: ['/usr/bin/google-chrome', '/usr/bin/microsoft-edge', '/usr/bin/chromium', '/usr/bin/chromium-browser'],
}

export function browserPath() {
  const named = process.env.CHECK_BROWSER
  const found = named ? [named].find(existsSync) : (PLACES[process.platform] ?? []).find(existsSync)
  if (!found) throw new Error(`No browser found${named ? ` at ${named}` : ''}. Install Edge or Chrome, or put its path in CHECK_BROWSER.`)
  return found
}
