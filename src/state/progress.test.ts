import { describe, expect, test } from 'vitest'
import { addScores, merge, type Merged, type Progress } from './progress'

const local: Progress = { done: {}, ex: {}, weak: {}, weakAt: {}, others: {} }
const server: Merged = { done: {}, mine: {}, others: {}, weak: {} }

describe('fusion avec le compte', () => {
  test('le changement le plus récent d’une leçon gagne', () => {
    const { done } = merge(
      { ...local, done: { a: { v: true, t: 5 }, b: { v: true, t: 5 }, c: { v: true, t: 1 } } },
      { ...server, done: { a: { v: false, t: 9 }, b: { v: false, t: 2 }, d: { v: true, t: 1 } } },
    )
    expect(done).toEqual({ a: { v: false, t: 9 }, b: { v: true, t: 5 }, c: { v: true, t: 1 }, d: { v: true, t: 1 } })
  })

  test('une réponse donnée pendant l’échange n’est pas perdue', () => {
    const { ex, others } = merge(
      { ...local, ex: { lecture: { ok: 3, n: 4 } }, others: { lecture: { ok: 1, n: 1 } } },
      { ...server, mine: { lecture: { ok: 2, n: 3 } }, others: { lecture: { ok: 5, n: 9 } } },
    )
    expect(ex.lecture).toEqual({ ok: 3, n: 4 })
    expect(addScores(ex, others).lecture).toEqual({ ok: 8, n: 13 })
  })

  test('les questions à revoir suivent le dernier appareil utilisé', () => {
    const before = { ...local, weak: { a: { x: 1 }, b: { x: 1 } }, weakAt: { a: 9 } }
    const { weak, weakAt } = merge(before, {
      ...server,
      weak: { a: { items: { y: 2 }, t: 5 }, b: { items: { y: 2 }, t: 5 } },
    })
    expect(weak).toEqual({ a: { x: 1 }, b: { y: 2 } })
    expect(weakAt).toEqual({ a: 9, b: 5 })
  })
})
