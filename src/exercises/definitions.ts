import type { StaffProps } from '../components/Staff'
import { stack } from '../music/notation'
import {
  FRENCH_NAMES,
  INTERVALS,
  buildChord,
  buildScale,
  chordInfo,
  englishName,
  frenchName,
  keyName,
  letterOf,
  noteCode,
  parseNote,
  pitchClass,
  spellKey,
  toMidi,
  transpose,
  type ChordId,
  type Note,
} from '../music/theory'
import { pick, shuffle } from './random'

/** Ce qu'il faut jouer : une touche précise, des notes dans n'importe quel ordre, ou une suite. */
export type Target =
  | { kind: 'key'; midi: number }
  | { kind: 'set'; classes: number[] }
  | { kind: 'sequence'; classes: number[]; names: string[] }

export type Question = {
  ask: string
  staff?: StaffProps
  /** Exemple à écouter pour répondre. */
  listen?: string
  choices?: string[]
  answer?: string
  target?: Target
  explanation: string
  /** Exemple joué après une erreur. */
  solution?: string
}

type Definition<Item> = {
  title: string
  description: string
  levels: string[]
  length?: number
  pool: (level: number) => Item[]
  make: (item: Item) => Question
}

// Chaque exercice a son propre type d'élément ; seul pool() alimente make().
const define = <Item,>(definition: Definition<Item>) => definition as unknown as Definition<unknown>

const lower = (note: Note | string) => frenchName(note).toLowerCase()
const plural = (count: number) => (count > 1 ? 's' : '')
const staffRange = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => letterOf((from + i) % 7) + Math.floor((from + i) / 7))

const ROOTS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
const NATURALS = [...'CDEFGAB']
const QUALITIES: ChordId[][] = [['M', 'm'], ['M', 'm', 'd', 'a'], ['7', 'M7', 'm7', 'h7']]
const HEARD_QUALITIES: ChordId[][] = [['M', 'm'], ['M', 'm', 'd', 'a'], ['7', 'M7', 'm7', 'd7']]

const TRITONE = 5
const HEARD_INTERVALS = [[2, 3, 7, 12], [0, 1, 2, 3, 4, 7], INTERVALS.map((_, i) => i).filter((i) => i !== 6)]
const heardName = (index: number) => (index === TRITONE ? 'triton' : INTERVALS[index].name)

type Cadence = 'parfaite' | 'plagale' | 'demi-cadence' | 'rompue'
const CADENCES: Record<Cadence, { chords: string[]; explanation: string }> = {
  parfaite: { chords: ['F', 'G', 'C'], explanation: 'V → I : parfaite.' },
  plagale: { chords: ['G', 'F', 'C'], explanation: 'IV → I : plagale.' },
  'demi-cadence': { chords: ['F', 'C', 'G'], explanation: 'Arrivée sur V : demi-cadence.' },
  rompue: { chords: ['F', 'G', 'A'], explanation: 'V → vi : rompue.' },
}
const cadencesFor = (level: number) => (Object.keys(CADENCES) as Cadence[]).slice(0, level ? 4 : 2)
const VOICINGS: Record<string, [right: string, left: string]> = {
  C: ['C4+E4+G4', 'C3'],
  F: ['C4+F4+A4', 'F2'],
  G: ['B3+D4+G4', 'G2'],
  A: ['C4+E4+A4', 'A2'],
}

export const EXERCISES = {
  lecture: define<['sol' | 'fa', string]>({
    title: 'Lire les notes',
    description: 'Joue la note affichée, ou choisis son nom.',
    levels: ['Clé de sol', 'Clé de fa', 'Les deux clés', 'Lignes supplémentaires'],
    pool: (level) => {
      const treble = level === 1 ? [] : level === 3 ? staffRange(26, 42) : staffRange(28, 38)
      const bass = level === 0 ? [] : level === 3 ? staffRange(14, 30) : staffRange(18, 28)
      return [
        ...treble.map((note): ['sol', string] => ['sol', note]),
        ...bass.map((note): ['fa', string] => ['fa', note]),
      ]
    },
    make: ([clef, note]) => ({
      ask: 'Quelle est cette note ?',
      staff: { notes: `${note}:1`, clef },
      choices: FRENCH_NAMES,
      answer: frenchName(note),
      target: { kind: 'key', midi: toMidi(note) },
      explanation: `C’est un ${lower(note)}.`,
      solution: `${note}:2`,
    }),
  }),

  touches: define<string>({
    title: 'Trouver les touches',
    description: 'Une note est demandée : joue-la à n’importe quelle octave.',
    levels: ['Touches blanches', 'Toutes les touches', 'Lettres anglaises'],
    pool: (level) => {
      if (level === 1) return ['C#', 'Db', 'D#', 'Eb', 'F#', 'Gb', 'G#', 'Ab', 'A#', 'Bb', 'C', 'F', 'B', 'E']
      // Le « ! » demande la lettre anglaise.
      return level === 2 ? NATURALS.map((letter) => `${letter}!`) : NATURALS
    },
    make: (item) => {
      const note = item.replace('!', '')
      const english = item !== note
      return {
        ask: `Joue ${english ? note : lower(note)}`,
        target: { kind: 'set', classes: [pitchClass(toMidi(note))] },
        explanation: `${english ? `${note} = ` : ''}${frenchName(note)} est maintenant allumé.`,
        solution: `${note}4:2`,
      }
    },
  }),

  interv: define<[level: number, interval: number]>({
    title: 'Nommer les intervalles',
    description: 'Lis deux notes et trouve la distance qui les sépare.',
    levels: ['Nom seul', 'Avec la qualité'],
    pool: (level) =>
      INTERVALS.map((_, i): [number, number] => [level, i]).filter(([, i]) => level > 0 || (i !== 5 && i !== 6)),
    make: ([level, index]) => {
      const { degrees, semitones, name } = INTERVALS[index]
      const answer = level ? name : name.split(' ')[0]
      let low: Note
      let high: Note
      do {
        low = parseNote(pick(NATURALS))
        high = transpose(low, degrees, semitones)
      } while (Math.abs(high.alter) > 1)
      const [a, b] = [noteCode(low), noteCode(high)]
      const others = INTERVALS.map((interval) => interval.name).filter((other) => other !== answer)
      return {
        ask: 'Quel est cet intervalle ?',
        staff: { notes: `${a}:2 ${b}:2` },
        choices: level
          ? shuffle([answer, ...shuffle(others).slice(0, 3)])
          : ['seconde', 'tierce', 'quarte', 'quinte', 'sixte', 'septième', 'octave'],
        answer,
        explanation: `${frenchName(low)} – ${frenchName(high)} : ${name}, ${semitones} demi-ton${plural(semitones)}.`,
        solution: `${a}:4 ${b}:4 ${a}+${b}:2`,
      }
    },
  }),

  armure: define<[accidentals: number, minor: boolean]>({
    title: 'Reconnaître les armures',
    description: 'Trouve la tonalité d’après les altérations à la clé.',
    levels: ['Majeures, jusqu’à 4', 'Toutes les majeures', 'Mineures'],
    pool: (level) => {
      const max = level ? 6 : 4
      return Array.from({ length: 2 * max + 1 }, (_, i): [number, boolean] => [i - max, level === 2])
    },
    make: ([accidentals, minor]) => {
      const answer = keyName(accidentals, minor)
      const count = Math.abs(accidentals)
      const near = [accidentals - 1, accidentals + 1, -accidentals, accidentals - 2, accidentals + 2, accidentals + 3, accidentals - 3]
        .map((value) => value + 0)
        .filter((value) => Math.abs(value) < 7 && value !== accidentals)
      return {
        ask: `Quelle tonalité ${minor ? 'mineure' : 'majeure'} ?`,
        staff: { notes: 'r:1', keySignature: accidentals },
        choices: shuffle([answer, ...[...new Set(near)].slice(0, 3).map((value) => keyName(value, minor))]),
        answer,
        explanation: count
          ? `${count} ${accidentals > 0 ? 'dièse' : 'bémol'}${plural(count)} à la clé : ${answer}.`
          : `Aucune altération : ${answer}.`,
      }
    },
  }),

  accord: define<[root: string, chord: ChordId]>({
    title: 'Construire les accords',
    description: 'Joue toutes les notes de l’accord demandé, dans l’ordre que tu veux.',
    levels: ['Majeurs et mineurs', 'Les quatre triades', 'Septièmes'],
    pool: (level) =>
      ROOTS.flatMap((root) => QUALITIES[level].map((id): [string, ChordId] => [root, id])).filter(([root, id]) =>
        buildChord(root, id).every((note) => Math.abs(note.alter) < 2),
      ),
    make: ([root, id]) => {
      const notes = buildChord(`${root}4`, id)
      return {
        ask: `Joue ${lower(root)} ${chordInfo(id).name} (${englishName(root)}${chordInfo(id).symbol})`,
        target: { kind: 'set', classes: notes.map((note) => pitchClass(toMidi(note))) },
        explanation: notes.map(frenchName).join(' – '),
        solution: `${stack(notes)}:2`,
      }
    },
  }),

  gamme: define<[root: string, scale: 'maj' | 'harm']>({
    title: 'Jouer les gammes',
    description: 'Joue la gamme en montant, de tonique à tonique.',
    levels: ['Majeures faciles', 'Toutes les majeures', 'Mineures harmoniques'],
    length: 5,
    pool: (level) => {
      if (level === 2) return ['A', 'E', 'D', 'B', 'G', 'C', 'F#', 'F'].map((root) => [root, 'harm'])
      return (level ? ROOTS : ['C', 'G', 'D', 'F', 'Bb']).map((root) => [root, 'maj'])
    },
    make: ([root, id]) => {
      const notes = buildScale(root + (toMidi(root) > 65 ? 3 : 4), id)
      notes.push(transpose(notes[0], 7, 12))
      const names = notes.map(frenchName)
      return {
        ask: `Joue la gamme de ${lower(root)} ${id === 'maj' ? 'majeur' : 'mineur harmonique'}`,
        target: { kind: 'sequence', classes: notes.map((note) => pitchClass(toMidi(note))), names },
        explanation: names.join(' '),
        solution: notes.map((note) => `${noteCode(note)}:8`).join(' '),
      }
    },
  }),

  oreille: define<[level: number, interval: number]>({
    title: 'Entendre les intervalles',
    description: 'Écoute deux notes et reconnais leur distance.',
    levels: ['Tierces, quinte, octave', 'Jusqu’à la quinte', 'Tous'],
    pool: (level) => HEARD_INTERVALS[level].map((index) => [level, index]),
    make: ([level, index]) => {
      const { semitones } = INTERVALS[index]
      const answer = heardName(index)
      const names = HEARD_INTERVALS[level].map(heardName)
      const root = 48 + Math.floor(Math.random() * 13)
      const [a, b] = [spellKey(root), spellKey(root + semitones)]
      const example = `${a}:4 ${b}:4 ${a}+${b}:2`
      return {
        ask: 'Quel intervalle entends-tu ?',
        listen: example,
        choices:
          names.length < 7
            ? names
            : shuffle([answer, ...shuffle(names.filter((name) => name !== answer)).slice(0, 5)]),
        answer,
        explanation: `${answer}, ${semitones} demi-ton${plural(semitones)}.`,
        solution: example,
      }
    },
  }),

  couleur: define<[level: number, chord: ChordId]>({
    title: 'Entendre les accords',
    description: 'Majeur, mineur ou autre : reconnais la couleur.',
    levels: ['Majeur ou mineur', 'Quatre triades', 'Septièmes'],
    pool: (level) => HEARD_QUALITIES[level].map((id) => [level, id]),
    make: ([level, id]) => {
      const notes = buildChord(pick(['C4', 'D4', 'Eb4', 'F4', 'G3', 'A3', 'Bb3']), id)
      const example = `${stack(notes)}:2 ${notes.map((note) => `${noteCode(note)}:8`).join(' ')}`
      const { name } = chordInfo(id)
      return {
        ask: 'Quel accord entends-tu ?',
        listen: example,
        choices: HEARD_QUALITIES[level].map((other) => chordInfo(other).name),
        answer: name,
        explanation: `${frenchName(notes[0])} ${name} : ${notes.map(frenchName).join(' ')}.`,
        solution: example,
      }
    },
  }),

  cadence: define<[level: number, cadence: Cadence]>({
    title: 'Entendre les cadences',
    description: 'Écoute l’accord de do, puis reconnais la fin de phrase.',
    levels: ['Parfaite ou plagale', 'Les quatre cadences'],
    pool: (level) => cadencesFor(level).map((name) => [level, name]),
    make: ([level, name]) => {
      const { chords, explanation } = CADENCES[name]
      const hand = (index: 0 | 1) => ['C', ...chords].map((chord) => `${VOICINGS[chord][index]}:2`).join(' ')
      const example = `${hand(0)} // ${hand(1)}`
      return {
        ask: 'Quelle cadence termine la phrase ?',
        listen: example,
        choices: cadencesFor(level),
        answer: name,
        explanation,
        solution: example,
      }
    },
  }),
}

export const RHYTHM = {
  title: 'Frapper le rythme',
  description: 'Suis la mesure de préparation, puis frappe le rythme écrit.',
  levels: ['Noires et blanches', 'Croches et silences', 'Pointés et syncopes', 'Doubles et triolets'],
}

/** Mesures à quatre temps, par niveau. */
export const RHYTHM_PATTERNS = [
  ['4 4 4 4', '2 4 4', '4 4 2', '2 2', '4 2 4'],
  ['8_ 8 4 8_ 8 4', '4 8_ 8 4 4', 'r4 4 8_ 8 4', '4 r4 8_ 8 4', '2 8_ 8 8_ 8'],
  ['4. 8 4 4', '2. 4', '8 4 8 2', '4. 8 4. 8', 'r8 8 4 r8 8 4'],
  [
    '16_ 16_ 16_ 16 4 8_ 8 4',
    '8_ 16_ 16 4 8_ 16_ 16 4',
    '8t_ 8t_ 8t 4 8t_ 8t_ 8t 4',
    '16_ 16_ 8 4 16_ 16_ 8 4',
    '4 8t_ 8t_ 8t 8_ 8 4',
  ],
]
export const rhythmNotes = (pattern: string) =>
  pattern
    .split(' ')
    .map((figure) => (figure.startsWith('r') ? `r:${figure.slice(1)}` : `B4:${figure}`))
    .join(' ')

export type QuestionExerciseId = keyof typeof EXERCISES
export type ExerciseId = QuestionExerciseId | 'rythme'

export const EXERCISE_LIST: { id: ExerciseId; title: string; description: string }[] = [
  ...(Object.keys(EXERCISES) as QuestionExerciseId[]).map((id) => ({ id, ...EXERCISES[id] })),
  { id: 'rythme', ...RHYTHM },
]
export const exerciseTitle = (id: ExerciseId) => (id === 'rythme' ? RHYTHM : EXERCISES[id]).title
export const isExerciseId = (id: string): id is ExerciseId => EXERCISE_LIST.some((exercise) => exercise.id === id)
