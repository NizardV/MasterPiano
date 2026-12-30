import { useEffect, useMemo, useState } from 'react'
import { later, stop } from '../audio/player'
import { parseScore, stack } from '../music/notation'
import {
  CHORDS,
  MAJOR_FINGERINGS,
  SCALES,
  buildChord,
  buildScale,
  chordInfo,
  englishName,
  frenchName,
  noteCode,
  toMidi,
  transpose,
  type ChordId,
  type ScaleId,
} from '../music/theory'
import { light } from '../state/keyboard'
import { TOOL_ROOTS, loadTools, saveTools, type ToolSettings, type ToolShape } from '../state/tools'
import { CircleOfFifths } from './CircleOfFifths'
import { ListenButton } from './ListenButton'
import { Metronome } from './Metronome'
import { Staff } from './Staff'

const STEP_NAMES: Record<number, string> = { 1: '½', 2: '1', 3: '1½' }

function describeScale(root: string, id: ScaleId) {
  const notes = buildScale(root + (toMidi(root) > 66 ? 3 : 4), id)
  notes.push(transpose(notes[0], 7, 12))
  const steps = notes.slice(1).map((note, i) => STEP_NAMES[toMidi(note) - toMidi(notes[i])])
  const fingering = id === 'maj' ? MAJOR_FINGERINGS[root] : undefined
  const name = SCALES[id].name.toLowerCase()
  return {
    notes,
    score: notes.map((note) => `${noteCode(note)}:4`).join(' '),
    name: `${frenchName(root)}, ${name.startsWith('mode') ? '' : 'gamme '}${name}`,
    fingers: fingering?.right.split('') ?? [],
    info:
      `Écarts : ${steps.join(' – ')} (en tons).` +
      (fingering
        ? ` Doigté, main droite : ${fingering.right.split('').join(' ')}. Main gauche : ${fingering.left.split('').join(' ')}.`
        : ''),
  }
}

function describeChord(root: string, id: ChordId) {
  const notes = buildChord(root + (toMidi(root) > 66 ? 3 : 4), id)
  const { name, symbol, tones } = chordInfo(id)
  return {
    notes,
    score: `${stack(notes)}:2 ${notes.map((note) => `${noteCode(note)}:4`).join(' ')}`,
    name: `${frenchName(root)} ${name}`,
    fingers: [] as string[],
    info: `Symbole : ${englishName(root)}${symbol}. Demi-tons depuis la fondamentale : ${tones.map(([, semitones]) => semitones).join(' – ')}.`,
  }
}

const describe = (root: string, shape: ToolShape) =>
  shape.startsWith('s:') ? describeScale(root, shape.slice(2) as ScaleId) : describeChord(root, shape.slice(2) as ChordId)

export function Tools() {
  const [settings, setSettings] = useState(loadTools)
  const { r: root, k: shape } = settings
  const change = (next: Partial<ToolSettings>) => setSettings((current) => ({ ...current, ...next }))
  useEffect(() => saveTools(settings), [settings])

  const { notes, score, name, info, fingers } = useMemo(() => describe(root, shape), [root, shape])
  useEffect(() => {
    light(notes.map(toMidi), fingers, true)
    return stop
  }, [notes, fingers])

  const relight = () => {
    later(() => light(notes.map(toMidi), fingers), parseScore(score)[0].end * 500 + 500)
  }

  return (
    <div className="wrap tools">
      <section className="wide">
        <h1>Gammes et accords</h1>
        <div className="row">
          <select aria-label="Tonique" value={root} onChange={(event) => change({ r: event.target.value })}>
            {TOOL_ROOTS.map((value) => (
              <option key={value} value={value}>{frenchName(value)} ({englishName(value)})</option>
            ))}
          </select>
          <select aria-label="Type" value={shape} onChange={(event) => change({ k: event.target.value as ToolShape })}>
            <optgroup label="Gammes">
              {(Object.keys(SCALES) as ScaleId[]).map((id) => (
                <option key={id} value={`s:${id}`}>{SCALES[id].name}</option>
              ))}
            </optgroup>
            <optgroup label="Accords">
              {(Object.keys(CHORDS) as ChordId[]).map((id) => (
                <option key={id} value={`c:${id}`}>Accord {chordInfo(id).name}</option>
              ))}
            </optgroup>
          </select>
        </div>
        <figure>
          <div className="scroll"><Staff notes={score} /></div>
          <figcaption>
            <ListenButton source={score} tempo={120} onPlay={relight} />
            <span><strong>{name}</strong> : {notes.map(frenchName).join(' ')}</span>
          </figcaption>
        </figure>
        <p>{info}</p>
      </section>
      <section>
        <h2>Cycle des quintes</h2>
        <CircleOfFifths root={root} onSelect={(r) => change({ r })} />
      </section>
      <section>
        <h2>Métronome</h2>
        <Metronome
          tempo={settings.bpm}
          beats={settings.sig}
          onTempo={(bpm) => change({ bpm })}
          onBeats={(sig) => change({ sig })}
        />
      </section>
    </div>
  )
}
