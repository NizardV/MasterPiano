import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { lessons } from '.'
import { Staff } from '../components/Staff'
import { isExerciseId } from '../exercises/definitions'
import { parseScore } from '../music/notation'
import { toMidi } from '../music/theory'

test('identifiants uniques, sans conflit avec les autres pages', () => {
  const ids = lessons.map((lesson) => lesson.id)
  expect(new Set(ids).size).toBe(ids.length)
  expect(ids.filter((id) => ['parcours', 'exercices', 'outils'].includes(id) || id.startsWith('ex-'))).toEqual([])
})

describe.each(lessons)('$id', (lesson) => {
  test('contenu complet', () => {
    expect(lesson.blocks.length).toBeGreaterThan(0)
    expect(lesson.summary).not.toBe('')
    expect(lesson.quiz.length).toBeGreaterThan(0)
    if (lesson.exercise) expect(isExerciseId(lesson.exercise)).toBe(true)
  })

  test('chaque question a une seule bonne réponse', () => {
    for (const { answer, others, explanation } of lesson.quiz) {
      expect(others.length).toBeGreaterThan(0)
      expect(new Set([answer, ...others]).size).toBe(others.length + 1)
      expect(explanation).not.toBe('')
    }
  })

  test('les exemples s’affichent, tiennent sur le clavier et finissent ensemble', () => {
    for (const block of lesson.blocks) {
      if (typeof block === 'string') continue
      const { caption, tempo: _tempo, ...staff } = block
      expect(caption).not.toBe('')
      expect(renderToStaticMarkup(<Staff {...staff} />)).not.toMatch(/NaN|undefined|Infinity/)
      const voices = parseScore(block.notes)
      for (const voice of voices) expect(voice.end).toBeCloseTo(voices[0].end)
      const midis = voices.flatMap((voice) => voice.events.flatMap((event) => event.notes.map(toMidi)))
      expect(midis.filter((midi) => midi < 21 || midi > 108)).toEqual([])
    }
  })
})
