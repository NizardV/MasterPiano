import { noteCode, parseNote, type Note } from './theory'

/**
 * Notation des exemples : « C4:4 D4:8_ E4:8 | r:2 C4+E4+G4:1 ».
 * Le chiffre est la figure (4 = noire), « . » pointe, « t » fait un triolet, « _ » relie à la croche suivante,
 * « r » est un silence, « + » empile un accord, « | » une barre de mesure et « // » sépare les deux mains.
 */
export type ScoreEvent = {
  /** Début et durée, en noires. */
  time: number
  beats: number
  figure: number
  dotted: boolean
  triplet: boolean
  joined: boolean
  rest: boolean
  notes: Note[]
}
export type Voice = { events: ScoreEvent[]; bars: number[]; end: number }

function parseVoice(source: string): Voice {
  let time = 0
  const events: ScoreEvent[] = []
  const bars: number[] = []
  for (const token of source.trim().split(/\s+/)) {
    if (token === '|') {
      bars.push(time)
      continue
    }
    const [names, duration = '4'] = token.split(':')
    const figure = parseInt(duration)
    const dotted = duration.includes('.')
    const triplet = duration.includes('t')
    const beats = (4 / figure) * (dotted ? 1.5 : 1) * (triplet ? 2 / 3 : 1)
    const rest = names === 'r'
    events.push({
      time,
      beats,
      figure,
      dotted,
      triplet,
      joined: duration.endsWith('_'),
      rest,
      notes: rest ? [] : names.split('+').map(parseNote),
    })
    time += beats
  }
  return { events, bars, end: time }
}

export const parseScore = (source: string): Voice[] => source.split('//').map(parseVoice)

export const stack = (notes: Note[]) => notes.map(noteCode).join('+')
