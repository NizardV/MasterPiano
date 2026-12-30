import { expect, test } from 'vitest'
import { parseScore } from './notation'

test('durées : point, triolet, croches et accord', () => {
  const [{ events, end }] = parseScore('C4:4. D4:8_ E4:8 r:4 F4:8t C4+E4+G4:1')
  expect(events.map((event) => event.beats)).toEqual([1.5, 0.5, 0.5, 1, expect.closeTo(1 / 3), 4])
  expect(events.map((event) => event.joined)).toEqual([false, true, false, false, false, false])
  expect(events[3].rest).toBe(true)
  expect(events[5].notes).toHaveLength(3)
  expect(end).toBeCloseTo(7.833, 3)
})

test('barres de mesure et deux mains', () => {
  const voices = parseScore('C4:2 D4:2 | E4:1 // C3:1 | C3:1')
  expect(voices).toHaveLength(2)
  expect(voices.map(({ bars, end }) => [bars, end])).toEqual([[[4], 8], [[4], 8]])
})
