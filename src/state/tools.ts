import { CHORDS, SCALES, type ChordId, type ScaleId } from '../music/theory'
import { load, save } from './storage'

const KEY = 'solfege-tools'
export const TOOL_ROOTS = ['C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
export const BEATS_PER_BAR = [2, 3, 4, 6]
export const [MIN_TEMPO, MAX_TEMPO] = [40, 208]

/** « s: » pour une gamme, « c: » pour un accord. */
export type ToolShape = `s:${ScaleId}` | `c:${ChordId}`
export type ToolSettings = { r: string; k: ToolShape; bpm: number; sig: number }

const isShape = (value: unknown): value is ToolShape => {
  if (typeof value !== 'string') return false
  const id = value.slice(2)
  return value.startsWith('s:') ? id in SCALES : value.startsWith('c:') && id in CHORDS
}

export function loadTools(): ToolSettings {
  const { r, k, bpm, sig } = load(KEY)
  return {
    r: TOOL_ROOTS.includes(r as string) ? (r as string) : 'C',
    k: isShape(k) ? k : 's:maj',
    bpm: typeof bpm === 'number' && bpm >= MIN_TEMPO && bpm <= MAX_TEMPO ? bpm : 72,
    sig: BEATS_PER_BAR.includes(sig as number) ? (sig as number) : 4,
  }
}
export const saveTools = (settings: ToolSettings) => save(KEY, settings)
