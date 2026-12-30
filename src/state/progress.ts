import type { ExerciseId } from '../exercises/definitions'
import { load, save } from './storage'
import { createStore } from './store'

export type Score = { ok: number; n: number }
type LessonState = { v: boolean; t: number }

export type Progress = {
  done: Record<string, LessonState>
  /** Réponses données sur cet appareil. */
  ex: Record<string, Score>
  /** Poids des questions ratées, par exercice : elles reviennent plus souvent. */
  weak: Record<string, Record<string, number>>
  /** Date du dernier changement de weak, par exercice. */
  weakAt: Record<string, number>
  /** Réponses données sur les autres appareils du compte. */
  others: Record<string, Score>
}

/** Ce que renvoie le serveur : l'état du compte, vu depuis cet appareil. */
export type Merged = {
  done: Record<string, LessonState>
  mine: Record<string, Score>
  others: Record<string, Score>
  weak: Record<string, { items: Record<string, number>; t: number }>
}

// Clé et format de la première version : la progression déjà enregistrée reste valable.
export const PROGRESS_KEY = 'solfege-piano-1'
const empty: Progress = { done: {}, ex: {}, weak: {}, weakAt: {}, others: {} }
const read = (): Progress => ({ ...empty, ...load(PROGRESS_KEY) })
const store = createStore(read())

let onChange = () => {}
/** Appelé après chaque leçon cochée et chaque réponse. */
export const onProgressChange = (listener: () => void) => (onChange = listener)

export const getProgress = store.get
/** Un autre onglet vient d'écrire. */
export const reloadProgress = () => store.set(read())

export function replaceProgress(next: Progress) {
  store.set(next)
  save(PROGRESS_KEY, next)
}
export const clearProgress = () => replaceProgress(empty)

function update(next: Progress) {
  replaceProgress(next)
  onChange()
}

export const useProgress = store.use
export const isDone = (progress: Progress, lessonId: string) => Boolean(progress.done[lessonId]?.v)

export function addScores(a: Record<string, Score>, b: Record<string, Score>) {
  const total = { ...a }
  for (const [id, { ok, n }] of Object.entries(b)) {
    total[id] = { ok: (total[id]?.ok ?? 0) + ok, n: (total[id]?.n ?? 0) + n }
  }
  return total
}
export function useScores() {
  const { ex, others } = useProgress()
  return addScores(ex, others)
}

/** Garde ce qui a changé ici pendant l'échange avec le serveur. */
export function merge(local: Progress, server: Merged): Progress {
  const next: Progress = {
    done: { ...local.done },
    ex: { ...local.ex },
    weak: { ...local.weak },
    weakAt: { ...local.weakAt },
    others: server.others,
  }
  for (const [id, lesson] of Object.entries(server.done)) {
    if (lesson.t >= (next.done[id]?.t ?? 0)) next.done[id] = lesson
  }
  for (const [id, score] of Object.entries(server.mine)) {
    if (score.n > (next.ex[id]?.n ?? 0)) next.ex[id] = score
  }
  for (const [id, { items, t }] of Object.entries(server.weak)) {
    if (t >= (next.weakAt[id] ?? 0)) {
      next.weak[id] = items
      next.weakAt[id] = t
    }
  }
  return next
}

export function setDone(lessonId: string, done: boolean) {
  const progress = store.get()
  update({ ...progress, done: { ...progress.done, [lessonId]: { v: done, t: Date.now() } } })
}

export const weakItems = (id: ExerciseId) => store.get().weak[id] ?? {}

export function recordAnswer(id: ExerciseId, correct: boolean, item?: string) {
  const progress = store.get()
  const score = progress.ex[id] ?? { ok: 0, n: 0 }
  const ex = { ...progress.ex, [id]: { ok: score.ok + (correct ? 1 : 0), n: score.n + 1 } }
  let { weak, weakAt } = progress
  if (item !== undefined) {
    const items = weak[id] ?? {}
    const weight = Math.max(0, Math.min(6, (items[item] ?? 0) + (correct ? -1 : 2)))
    weak = { ...weak, [id]: { ...items, [item]: weight } }
    weakAt = { ...weakAt, [id]: Date.now() }
  }
  update({ ...progress, ex, weak, weakAt })
}
