import type { ExerciseId } from '../exercises/definitions'
import { load, save } from './storage'
import { createStore } from './store'

type Progress = {
  done: Record<string, { v: boolean; t: number }>
  ex: Record<string, { ok: number; n: number }>
  /** Poids des questions ratées, par exercice : elles reviennent plus souvent. */
  weak: Record<string, Record<string, number>>
}

// Clé et format de la première version : la progression déjà enregistrée reste valable.
const KEY = 'solfege-piano-1'
const store = createStore<Progress>({ done: {}, ex: {}, weak: {}, ...load(KEY) })

function update(next: Progress) {
  store.set(next)
  save(KEY, next)
}

export const useProgress = store.use
export const isDone = (progress: Progress, lessonId: string) => Boolean(progress.done[lessonId]?.v)

export function setDone(lessonId: string, done: boolean) {
  const progress = store.get()
  update({ ...progress, done: { ...progress.done, [lessonId]: { v: done, t: Date.now() } } })
}

export const weakItems = (id: ExerciseId) => store.get().weak[id] ?? {}

export function recordAnswer(id: ExerciseId, correct: boolean, item?: string) {
  const progress = store.get()
  const score = progress.ex[id] ?? { ok: 0, n: 0 }
  const ex = { ...progress.ex, [id]: { ok: score.ok + (correct ? 1 : 0), n: score.n + 1 } }
  let { weak } = progress
  if (item !== undefined) {
    const items = weak[id] ?? {}
    const weight = Math.max(0, Math.min(6, (items[item] ?? 0) + (correct ? -1 : 2)))
    weak = { ...weak, [id]: { ...items, [item]: weight } }
  }
  update({ ...progress, ex, weak })
}
