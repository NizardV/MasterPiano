import { useEffect, useRef, useState } from 'react'
import { audio, click, later, stop } from '../audio/player'
import { RHYTHM_PATTERNS, rhythmNotes } from '../exercises/definitions'
import { pick } from '../exercises/random'
import { describeTaps, gradeTaps } from '../exercises/rhythm'
import { parseScore } from '../music/notation'
import { saveTempo, savedTempo } from '../state/levels'
import { recordAnswer } from '../state/progress'
import { ListenButton } from './ListenButton'
import { Staff } from './Staff'

const INSTRUCTIONS = 'Quatre clics, puis à toi. Frappe la zone ci-dessous ou la barre d’espace.'
const drawMeasures = (level: number) => [0, 1].map(() => rhythmNotes(pick(RHYTHM_PATTERNS[level])))

export function Rhythm({ level }: { level: number }) {
  const [measures, setMeasures] = useState(() => drawMeasures(level))
  const [tempo, setTempo] = useState(savedTempo)
  const [message, setMessage] = useState(INSTRUCTIONS)
  const [tapped, setTapped] = useState(false)
  /** Prise en cours : instant du premier temps et frappes reçues. */
  const take = useRef<{ start: number; taps: number[] } | null>(null)
  const score = measures.join(' | ')

  useEffect(() => stop, [])

  const cancel = () => {
    take.current = null
    stop()
  }

  const start = () => {
    cancel()
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    const ctx = audio()
    const beat = 60 / tempo
    const first = ctx.currentTime + 0.15
    for (let i = 0; i < 12; i++) click(first + i * beat, i % 4 === 0)

    const expected = parseScore(score)[0].events.filter((event) => !event.rest).map((event) => event.time * beat)
    // On entend le clic avec le retard de la sortie audio : on l'ajoute au départ.
    const current = { start: first + 4 * beat + (ctx.outputLatency || ctx.baseLatency || 0), taps: [] as number[] }
    take.current = current

    for (let i = 0; i < 4; i++) later(() => setMessage(`${i + 1}…`), 150 + i * beat * 1000)
    later(() => setMessage('À toi !'), 150 + 3.8 * beat * 1000)
    later(() => {
      take.current = null
      const grade = gradeTaps(expected, current.taps, beat)
      recordAnswer('rythme', grade.success)
      setMessage(describeTaps(expected.length, current.taps.length, grade))
    }, 450 + 12 * beat * 1000)
  }

  const tap = () => {
    if (!take.current) return
    take.current.taps.push(audio().currentTime - take.current.start)
    setTapped(true)
    setTimeout(() => setTapped(false), 90)
  }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || event.repeat || !take.current) return
      event.preventDefault()
      tap()
    }
    addEventListener('keydown', onKeyDown)
    return () => removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <>
      <figure>
        <div className="scroll two">
          {measures.map((measure, i) => (
            <Staff key={i} notes={measure} time={i ? undefined : '4/4'} playedWithin={{ source: score, from: i * 4 }} />
          ))}
        </div>
      </figure>
      <div className="row">
        <button type="button" className="btn main" onClick={start}>Démarrer</button>
        <ListenButton
          source={score}
          tempo={tempo}
          showKeys={false}
          label="Écouter le modèle"
          onPlay={() => {
            take.current = null
          }}
        />
        <button
          type="button"
          className="btn"
          onClick={() => {
            cancel()
            setMeasures(drawMeasures(level))
            setMessage(INSTRUCTIONS)
          }}
        >
          Autre rythme
        </button>
        <label>
          Tempo
          <select
            value={tempo}
            onChange={(event) => {
              const next = Number(event.target.value)
              setTempo(next)
              saveTempo(next)
            }}
          >
            {[50, 60, 72, 84, 100].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
      </div>
      <p className="msg" aria-live="polite">{message}</p>
      <button
        type="button"
        id="tap"
        className={tapped ? 'btn ok' : 'btn'}
        onPointerDown={(event) => {
          event.preventDefault()
          tap()
        }}
      >
        Frapper ici
      </button>
    </>
  )
}
