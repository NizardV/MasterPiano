import { spellKey, frenchName } from '../music/theory'
import { createStore } from './store'

export const LOWEST_KEY = 36
export const HIGHEST_KEY = 84
export const MIDDLE_C = 60

type Mark = 'lit' | 'good' | 'bad'
export type KeyState = Partial<Record<Mark, boolean>> & { finger?: string }

const keys = createStore<Readonly<Record<number, KeyState>>>({})
/** Dernières touches jouées ensemble, affichées sur la portée d'accueil. */
const played = createStore<{ midis: number[]; status: string }>({ midis: [], status: 'Point rouge : do central' })
export const useKeys = keys.use
export const usePlayed = played.use

export function mark(midi: number, kind: Mark, on: boolean) {
  if (midi < LOWEST_KEY || midi > HIGHEST_KEY) return
  keys.set({ ...keys.get(), [midi]: { ...keys.get()[midi], [kind]: on } })
}

export function flash(midi: number, kind: Mark, duration = 450) {
  mark(midi, kind, true)
  setTimeout(() => mark(midi, kind, false), duration)
}

/** Remplace tout ce qui est allumé. */
export function light(midis: number[], fingers: string[] = [], scroll = false) {
  keys.set(Object.fromEntries(midis.map((midi, i) => [midi, { lit: true, finger: fingers[i] }])))
  if (scroll && midis.length) center(midis[0] + 4)
}

let centerKey: (midi: number) => void = () => {}
export const center = (midi: number) => centerKey(midi)
export const onCenter = (handler: (midi: number) => void) => {
  centerKey = handler
}

let lastPlayed = -Infinity
export function showPlayed(midi: number) {
  const now = performance.now()
  const { midis } = played.get()
  played.set({
    midis: now - lastPlayed < 900 ? [...new Set([...midis, midi])].slice(-6) : [midi],
    status: frenchName(spellKey(midi)) + (midi === MIDDLE_C ? ' central' : ''),
  })
  lastPlayed = now
}
/** Accord d'exemple, que la première note jouée remplace. */
export function resetPlayed() {
  lastPlayed = -Infinity
  played.set({ ...played.get(), midis: [48, 60, 64, 67] })
}
