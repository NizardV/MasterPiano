/** Une note écrite : degré (0 = do), altération en demi-tons, octave (4 = celle du do central). */
export type Note = { step: number; alter: number; octave: number }

const LETTERS = 'CDEFGAB'
const NAMES = ['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si']
const NATURAL_SEMITONES = [0, 2, 4, 5, 7, 9, 11]
const ALTER_CODES: Record<string, number> = { bb: -2, b: -1, '#': 1, '##': 2 }
export const ACCIDENTALS: Record<number, string> = { [-2]: '♭♭', [-1]: '♭', 0: '', 1: '♯', 2: '𝄪' }

/** Lit « F#4 » ou « Bb » (octave 4 par défaut). */
export function parseNote(text: string): Note {
  const match = /^([A-G])(bb|b|##|#)?(\d)?$/.exec(text)
  if (!match) throw new Error(`Note illisible : ${text}`)
  return { step: LETTERS.indexOf(match[1]), alter: ALTER_CODES[match[2]] ?? 0, octave: Number(match[3] ?? 4) }
}

const toNote = (note: Note | string) => (typeof note === 'string' ? parseNote(note) : note)

export function toMidi(note: Note | string): number {
  const { step, alter, octave } = toNote(note)
  return 12 * (octave + 1) + NATURAL_SEMITONES[step] + alter
}

/** Écriture lue par parseNote. */
export function noteCode({ step, alter, octave }: Note): string {
  const code = Object.keys(ALTER_CODES).find((key) => ALTER_CODES[key] === alter) ?? ''
  return LETTERS[step] + code + octave
}

export const letterOf = (step: number) => LETTERS[step]

export function frenchName(note: Note | string): string {
  const { step, alter } = toNote(note)
  return NAMES[step] + ACCIDENTALS[alter]
}

export const FRENCH_NAMES = NAMES

/** Lettre anglaise avec de vrais signes : « Bb » donne « B♭ ». */
export const englishName = (root: string) => root.replace('b', '♭').replace('#', '♯')

/** Rang de la note sur la portée, sans tenir compte de l'altération. */
export const staffIndex = (note: Note) => note.octave * 7 + note.step

/** Note située `degrees` degrés et `semitones` demi-tons plus haut. */
export function transpose(from: Note | string, degrees: number, semitones: number): Note {
  const note = toNote(from)
  const index = staffIndex(note) + degrees
  const target = { step: index % 7, octave: Math.floor(index / 7), alter: 0 }
  target.alter = toMidi(note) + semitones - toMidi(target)
  return target
}

const KEY_SPELLING = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
/** Écriture usuelle d'une touche du clavier. */
export const spellKey = (midi: number) => KEY_SPELLING[midi % 12] + (Math.floor(midi / 12) - 1)
export const pitchClass = (midi: number) => ((midi % 12) + 12) % 12

type Scale = { name: string; semitones: number[]; degrees?: number[] }
export const SCALES = {
  maj: { name: 'Majeure', semitones: [0, 2, 4, 5, 7, 9, 11] },
  min: { name: 'Mineure naturelle', semitones: [0, 2, 3, 5, 7, 8, 10] },
  harm: { name: 'Mineure harmonique', semitones: [0, 2, 3, 5, 7, 8, 11] },
  melo: { name: 'Mineure mélodique (montante)', semitones: [0, 2, 3, 5, 7, 9, 11] },
  pmaj: { name: 'Pentatonique majeure', semitones: [0, 2, 4, 7, 9], degrees: [0, 1, 2, 4, 5] },
  pmin: { name: 'Pentatonique mineure', semitones: [0, 3, 5, 7, 10], degrees: [0, 2, 3, 4, 6] },
  blues: { name: 'Blues', semitones: [0, 3, 5, 6, 7, 10], degrees: [0, 2, 3, 4, 4, 6] },
  dor: { name: 'Mode dorien', semitones: [0, 2, 3, 5, 7, 9, 10] },
  phr: { name: 'Mode phrygien', semitones: [0, 1, 3, 5, 7, 8, 10] },
  lyd: { name: 'Mode lydien', semitones: [0, 2, 4, 6, 7, 9, 11] },
  mix: { name: 'Mode mixolydien', semitones: [0, 2, 4, 5, 7, 9, 10] },
  loc: { name: 'Mode locrien', semitones: [0, 1, 3, 5, 6, 8, 10] },
} satisfies Record<string, Scale>
export type ScaleId = keyof typeof SCALES

export function buildScale(root: string, id: ScaleId): Note[] {
  const { semitones, degrees }: Scale = SCALES[id]
  return semitones.map((value, i) => transpose(root, degrees?.[i] ?? i, value))
}

type Chord = { name: string; symbol: string; tones: [degree: number, semitones: number][] }
export const CHORDS = {
  M: { name: 'majeur', symbol: '', tones: [[0, 0], [2, 4], [4, 7]] },
  m: { name: 'mineur', symbol: 'm', tones: [[0, 0], [2, 3], [4, 7]] },
  d: { name: 'diminué', symbol: 'dim', tones: [[0, 0], [2, 3], [4, 6]] },
  a: { name: 'augmenté', symbol: 'aug', tones: [[0, 0], [2, 4], [4, 8]] },
  s2: { name: 'suspendu 2', symbol: 'sus2', tones: [[0, 0], [1, 2], [4, 7]] },
  s4: { name: 'suspendu 4', symbol: 'sus4', tones: [[0, 0], [3, 5], [4, 7]] },
  7: { name: 'septième de dominante', symbol: '7', tones: [[0, 0], [2, 4], [4, 7], [6, 10]] },
  M7: { name: 'septième majeure', symbol: 'maj7', tones: [[0, 0], [2, 4], [4, 7], [6, 11]] },
  m7: { name: 'mineur septième', symbol: 'm7', tones: [[0, 0], [2, 3], [4, 7], [6, 10]] },
  h7: { name: 'demi-diminué', symbol: 'm7♭5', tones: [[0, 0], [2, 3], [4, 6], [6, 10]] },
  d7: { name: 'septième diminuée', symbol: 'dim7', tones: [[0, 0], [2, 3], [4, 6], [6, 9]] },
} satisfies Record<string, Chord>
// Une clé « 7 » écrite sans guillemets est un nombre pour TypeScript.
export type ChordId = `${keyof typeof CHORDS}`
export const chordInfo = (id: ChordId): Chord => CHORDS[id]

export const buildChord = (root: string, id: ChordId): Note[] =>
  chordInfo(id).tones.map(([degree, semitones]) => transpose(root, degree, semitones))

/** Nom de l'accord formé par des touches, ou null. La note la plus grave est essayée d'abord comme fondamentale. */
export function identifyChord(midis: number[]): string | null {
  const classes = [...new Set([...midis].sort((a, b) => a - b).map(pitchClass))]
  if (classes.length < 3) return null
  for (const root of classes) {
    for (const id of Object.keys(CHORDS) as ChordId[]) {
      const tones = chordInfo(id).tones.map(([, semitones]) => pitchClass(root + semitones))
      if (tones.length === classes.length && tones.every((tone) => classes.includes(tone))) {
        return `${frenchName(spellKey(root + 60))} ${chordInfo(id).name}`
      }
    }
  }
  return null
}

export const INTERVALS: { degrees: number; semitones: number; name: string }[] = [
  { degrees: 1, semitones: 1, name: 'seconde mineure' },
  { degrees: 1, semitones: 2, name: 'seconde majeure' },
  { degrees: 2, semitones: 3, name: 'tierce mineure' },
  { degrees: 2, semitones: 4, name: 'tierce majeure' },
  { degrees: 3, semitones: 5, name: 'quarte juste' },
  { degrees: 3, semitones: 6, name: 'quarte augmentée' },
  { degrees: 4, semitones: 6, name: 'quinte diminuée' },
  { degrees: 4, semitones: 7, name: 'quinte juste' },
  { degrees: 5, semitones: 8, name: 'sixte mineure' },
  { degrees: 5, semitones: 9, name: 'sixte majeure' },
  { degrees: 6, semitones: 10, name: 'septième mineure' },
  { degrees: 6, semitones: 11, name: 'septième majeure' },
  { degrees: 7, semitones: 12, name: 'octave juste' },
]

/** Tonalités par nombre d'altérations, de 6 bémols (-6) à 6 dièses (6). */
const MAJOR_KEYS = ['Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#']
const MINOR_KEYS = ['Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'G#', 'D#']
export const majorKey = (accidentals: number) => MAJOR_KEYS[accidentals + 6]
export const minorKey = (accidentals: number) => MINOR_KEYS[accidentals + 6]
export const keyName = (accidentals: number, minor: boolean) =>
  minor ? `${frenchName(minorKey(accidentals))} mineur` : `${frenchName(majorKey(accidentals))} majeur`

/** Lettres altérées par l'armure, dans l'ordre d'écriture. */
export const keyAccidentals = (accidentals: number) =>
  (accidentals > 0 ? 'FCGDAEB' : 'BEADGCF').slice(0, Math.abs(accidentals)).split('')

const C_FINGERING = { right: '12312345', left: '54321321' }
const F_SHARP_FINGERING = { right: '23412312', left: '43213214' }
/** Doigtés des gammes majeures sur une octave. */
export const MAJOR_FINGERINGS: Record<string, { right: string; left: string }> = {
  C: C_FINGERING,
  G: C_FINGERING,
  D: C_FINGERING,
  A: C_FINGERING,
  E: C_FINGERING,
  F: { right: '12341234', left: '54321321' },
  B: { right: '12312345', left: '43214321' },
  Bb: { right: '41231234', left: '32143213' },
  Eb: { right: '31234123', left: '32143213' },
  Ab: { right: '34123123', left: '32143213' },
  Db: { right: '23123412', left: '32143213' },
  Gb: F_SHARP_FINGERING,
  'F#': F_SHARP_FINGERING,
}
