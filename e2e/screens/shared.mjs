// Names every tab screen has.
export const heading = (page, name, exact) => page.getByRole('heading', { name, exact }).first().waitFor()
export const press = (page, name, exact) => page.getByRole('button', { name, exact }).first().click()
/** Takes hold of the page's clock, at noon today: the app ends a session when the day does, and these checks move the clock minutes on. */
export const fromNoon = page => page.clock.install({ time: new Date(new Date().setHours(12, 0, 0, 0)) })
export const closeSheet = page => page.locator('dialog.sheet[open]').getByRole('button', { name: 'Close' }).click()

export const tabs = ['Today', 'Plan', 'Progress', 'Body'].map(t => [`tab ${t}`, p => p.getByRole('button', { name: t }).last(), 1, 1])
export const gear = ['the settings gear', p => p.getByRole('button', { name: 'Settings', exact: true }), 1, 1]
/** A name that lives in the sheet behind a pill. */
export const inSheet = (pill, name) => [`${name} in its sheet`, p => p.locator('dialog.sheet[open]').getByRole('button', { name }), 1, 1,
  { before: p => p.getByRole('button', { name: pill }).click(), after: closeSheet }]
