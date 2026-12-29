// The same three muscles as public/favicon.svg; src/lib/logo.test.ts keeps the two alike.
const MUSCLES = [
  'M34,15 C41.5,15 46,25 46,39 C46,57 41.5,85 35.5,85 C29,85 21,60 21,41 C21,25 26.5,15 34,15 Z',
  'M50.5,21.5 C50.1,18 51.5,16.4 54.7,15.7 C60,14.5 66,14 72,14.6 C80,15.4 86,17.3 86,20.5 C86,25 71,37.6 57.5,37.9 C53,38 51.5,36 51.2,32 C51,28.5 50.8,25 50.5,21.5 Z',
  'M51.3,47 C51.5,44 53,42.9 55.7,42.8 C65,42.3 76,44 76,47.5 C76,52 63,60.9 54.5,60.9 C50.9,60.9 50,59 50.3,55.8 C50.6,52.8 51.1,50 51.3,47 Z',
]

/** The mark and the name, in the colour of the text around them. */
export function Logo() {
  return (
    <p className="logo">
      <svg viewBox="20 13.5 67 72.5" aria-hidden="true">{MUSCLES.map(d => <path key={d} d={d} />)}</svg>
      Formitari
    </p>
  )
}
