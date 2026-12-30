import type { ExerciseId } from '../exercises/definitions'
import { load, save } from './storage'

// Niveau choisi par exercice, et tempo du rythme sous « bpm ».
const KEY = 'solfege-lvl'

function read(name: string, fallback: number) {
  const value = load(KEY)[name]
  return typeof value === 'number' ? value : fallback
}
const write = (name: string, value: number) => save(KEY, { ...load(KEY), [name]: value })

export const savedLevel = (id: ExerciseId, count: number) => Math.min(read(id, 0), count - 1)
export const saveLevel = (id: ExerciseId, level: number) => write(id, level)
export const savedTempo = () => read('bpm', 60)
export const saveTempo = (tempo: number) => write('bpm', tempo)
