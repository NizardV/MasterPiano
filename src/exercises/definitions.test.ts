import { describe, expect, test } from 'vitest'
import { parseScore } from '../music/notation'
import { pitchClass, toMidi } from '../music/theory'
import { EXERCISES, RHYTHM, RHYTHM_PATTERNS, rhythmNotes, type QuestionExerciseId } from './definitions'
import { describeTaps, gradeTaps } from './rhythm'

const classes = (score: string) =>
  parseScore(score)[0].events.flatMap((event) => event.notes.map((note) => pitchClass(toMidi(note))))

describe.each(Object.keys(EXERCISES) as QuestionExerciseId[])('%s', (id) => {
  const { levels, pool, make } = EXERCISES[id]

  test.each(levels.map((name, level) => [name, level] as const))('niveau %s', (_, level) => {
    const items = pool(level)
    expect(items.length).toBeGreaterThan(1)
    expect(new Set(items.map((item) => JSON.stringify(item))).size).toBe(items.length)
    for (const item of items) {
      const { ask, choices, answer, target, explanation, solution } = make(item)
      expect(`${ask} ${explanation}`).not.toMatch(/undefined|NaN/)
      if (choices) {
        expect(choices.filter((choice) => choice === answer)).toHaveLength(1)
        expect(new Set(choices).size).toBe(choices.length)
      } else {
        expect(target).toBeDefined()
      }
      // La correction jouée est bien la réponse attendue.
      if (target?.kind === 'key') expect(parseScore(solution!)[0].events[0].notes.map(toMidi)).toEqual([target.midi])
      if (target?.kind === 'set') expect(classes(solution!)).toEqual(target.classes)
      if (target?.kind === 'sequence') {
        expect(classes(solution!)).toEqual(target.classes)
        expect(target.classes).toHaveLength(8)
      }
    }
  })
})

describe('rythme', () => {
  test('un jeu de mesures à quatre temps par niveau', () => {
    expect(RHYTHM_PATTERNS).toHaveLength(RHYTHM.levels.length)
    for (const pattern of RHYTHM_PATTERNS.flat()) expect(parseScore(rhythmNotes(pattern))[0].end).toBeCloseTo(4)
  })

  test('frappes justes, un peu en retard', () => {
    const grade = gradeTaps([0, 1, 2], [0.05, 1.05, 2.05], 1)
    expect(grade).toEqual({ hits: 3, extra: 0, offset: 50, success: true })
    expect(describeTaps(3, 3, grade)).toBe('3 frappes justes sur 3. Rythme réussi. Tu es en retard d’environ 50 ms.')
  })

  test('frappe manquée et frappe en trop', () => {
    const grade = gradeTaps([0, 1, 2], [0, 1.5], 1)
    expect(grade).toMatchObject({ hits: 1, extra: 1, success: false })
    expect(describeTaps(3, 2, grade)).toBe('1 frappe juste sur 3, 1 en trop ou décalée.')
  })
})
