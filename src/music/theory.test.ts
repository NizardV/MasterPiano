import { describe, expect, test } from 'vitest'
import {
  CHORDS,
  MAJOR_FINGERINGS,
  SCALES,
  buildChord,
  buildScale,
  frenchName,
  identifyChord,
  keyAccidentals,
  keyName,
  majorKey,
  minorKey,
  noteCode,
  parseNote,
  pitchClass,
  spellKey,
  toMidi,
  transpose,
  type ChordId,
  type ScaleId,
} from './theory'

const names = (notes: ReturnType<typeof buildScale>) => notes.map(frenchName).join(' ')
const KEYS = Array.from({ length: 13 }, (_, i) => i - 6)

describe('notes', () => {
  test('le do central est la touche 60, le la du diapason la 69', () => {
    expect(toMidi('C4')).toBe(60)
    expect(toMidi('A4')).toBe(69)
  })
  test.each(['C4', 'F#3', 'Bb5', 'Ebb2', 'G##4'])('%s se relit à l’identique', (code) => {
    expect(noteCode(parseNote(code))).toBe(code)
  })
  test('une note illisible est refusée', () => {
    expect(() => parseNote('H4')).toThrow('H4')
  })
  test('chaque touche du piano a un nom qui la retrouve', () => {
    for (let midi = 21; midi <= 108; midi++) expect(toMidi(spellKey(midi))).toBe(midi)
  })
  test('une transposition garde la bonne lettre', () => {
    expect(noteCode(transpose('B3', 2, 3))).toBe('D4')
    expect(noteCode(transpose('F4', 3, 5))).toBe('Bb4')
    expect(noteCode(transpose('F4', 3, 6))).toBe('B4')
  })
})

describe('gammes', () => {
  test.each<[string, ScaleId, string]>([
    ['C', 'maj', 'Do Ré Mi Fa Sol La Si'],
    ['Eb', 'maj', 'Mi♭ Fa Sol La♭ Si♭ Do Ré'],
    ['F#', 'maj', 'Fa♯ Sol♯ La♯ Si Do♯ Ré♯ Mi♯'],
    ['A', 'min', 'La Si Do Ré Mi Fa Sol'],
    ['A', 'harm', 'La Si Do Ré Mi Fa Sol♯'],
    ['A', 'melo', 'La Si Do Ré Mi Fa♯ Sol♯'],
    ['C', 'pmaj', 'Do Ré Mi Sol La'],
    ['A', 'pmin', 'La Do Ré Mi Sol'],
    ['A', 'blues', 'La Do Ré Mi♭ Mi Sol'],
    ['D', 'dor', 'Ré Mi Fa Sol La Si Do'],
    ['E', 'phr', 'Mi Fa Sol La Si Do Ré'],
    ['F', 'lyd', 'Fa Sol La Si Do Ré Mi'],
    ['G', 'mix', 'Sol La Si Do Ré Mi Fa'],
    ['B', 'loc', 'Si Do Ré Mi Fa Sol La'],
  ])('%s %s', (root, id, expected) => {
    expect(names(buildScale(root, id))).toBe(expected)
  })
  test('toutes montent', () => {
    for (const id of Object.keys(SCALES) as ScaleId[]) {
      const midis = buildScale('C4', id).map(toMidi)
      expect(midis).toEqual([...new Set(midis)].sort((a, b) => a - b))
    }
  })
})

describe('armures', () => {
  test('chaque armure contient exactement les altérations de ses deux gammes', () => {
    for (const count of KEYS) {
      const expected = keyAccidentals(count).sort()
      for (const scale of [buildScale(majorKey(count), 'maj'), buildScale(minorKey(count), 'min')]) {
        const altered = scale.filter((note) => note.alter)
        expect(altered.every((note) => note.alter === Math.sign(count))).toBe(true)
        expect(altered.map((note) => noteCode(note)[0]).sort()).toEqual(expected)
      }
    }
  })
  test('noms', () => {
    expect(keyName(0, false)).toBe('Do majeur')
    expect(keyName(-3, true)).toBe('Do mineur')
    expect(keyName(4, true)).toBe('Do♯ mineur')
  })
  test('chaque tonalité majeure a un doigté de huit notes', () => {
    for (const count of KEYS) {
      const { right, left } = MAJOR_FINGERINGS[majorKey(count)]
      expect([right, left].every((hand) => /^[1-5]{8}$/.test(hand))).toBe(true)
    }
  })
})

describe('accords', () => {
  test.each<[string, ChordId, string]>([
    ['C', 'M', 'Do Mi Sol'],
    ['C', 'm', 'Do Mi♭ Sol'],
    ['B', 'd', 'Si Ré Fa'],
    ['C', 'a', 'Do Mi Sol♯'],
    ['D', 's2', 'Ré Mi La'],
    ['D', 's4', 'Ré Sol La'],
    ['G', '7', 'Sol Si Ré Fa'],
    ['F', 'M7', 'Fa La Do Mi'],
    ['D', 'm7', 'Ré Fa La Do'],
    ['B', 'h7', 'Si Ré Fa La'],
    ['B', 'd7', 'Si Ré Fa La♭'],
  ])('%s %s', (root, id, expected) => {
    expect(names(buildChord(root, id))).toBe(expected)
  })
  test('chaque accord en position fondamentale est reconnu', () => {
    for (let root = 48; root < 60; root++) {
      for (const id of Object.keys(CHORDS) as ChordId[]) {
        const midis = buildChord(spellKey(root), id).map(toMidi)
        expect(identifyChord(midis)).toBe(`${frenchName(spellKey(root))} ${CHORDS[id].name}`)
      }
    }
  })
  test('un renversement garde son nom, deux notes n’en ont pas', () => {
    expect(identifyChord([64, 67, 72])).toBe('Do majeur')
    expect(identifyChord([60, 64])).toBeNull()
    expect(identifyChord([60, 61, 62])).toBeNull()
  })
})

test('pitchClass accepte les nombres négatifs', () => {
  expect(pitchClass(-1)).toBe(11)
})
