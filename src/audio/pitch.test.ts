import { expect, test } from 'vitest'
import { detectPitch, frequencyToMidi } from './pitch'

const RATE = 48000
/** Son riche en harmoniques, proche d'une corde de piano. */
const note = (midi: number, level = 0.2) => {
  const frequency = 440 * 2 ** ((midi - 69) / 12)
  return Float32Array.from({ length: 4096 }, (_, i) =>
    [1, 0.5, 0.28, 0.16].reduce(
      (sum, harmonic, rank) => sum + level * harmonic * Math.sin((2 * Math.PI * frequency * (rank + 1) * i) / RATE),
      0,
    ),
  )
}

test('reconnaît chaque touche du clavier affiché', () => {
  for (let midi = 36; midi <= 84; midi++) {
    expect(frequencyToMidi(detectPitch(note(midi), RATE).frequency)).toBe(midi)
  }
})

test('ignore le silence et le bruit', () => {
  expect(detectPitch(note(60, 0.001), RATE).frequency).toBe(0)
  let seed = 7
  const noise = Float32Array.from({ length: 4096 }, () => (seed = (seed * 48271) % 2147483647) / 2147483647 - 0.5)
  expect(detectPitch(noise, RATE).frequency).toBe(0)
})
