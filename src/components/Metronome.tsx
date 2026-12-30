import { useEffect, useRef, useState } from 'react'
import { audio, click } from '../audio/player'
import { BEATS_PER_BAR, MAX_TEMPO, MIN_TEMPO } from '../state/tools'

type Props = { tempo: number; beats: number; onTempo: (tempo: number) => void; onBeats: (beats: number) => void }

export function Metronome({ tempo, beats, onTempo, onBeats }: Props) {
  const [running, setRunning] = useState(false)
  const [active, setActive] = useState(-1)
  const taps = useRef<number[]>([])
  // Le tempo peut changer sans interrompre la pulsation.
  const settings = useRef({ tempo, beats })
  useEffect(() => {
    settings.current = { tempo, beats }
  }, [tempo, beats])

  useEffect(() => {
    if (!running) return
    const ctx = audio()
    const lights: ReturnType<typeof setTimeout>[] = []
    let count = 0
    let next = ctx.currentTime + 0.1
    // Les clics sont programmés un peu à l'avance sur l'horloge audio, plus régulière que les minuteries.
    const timer = setInterval(() => {
      while (next < ctx.currentTime + 0.12) {
        const beat = count % settings.current.beats
        click(next, beat === 0)
        lights.push(setTimeout(() => setActive(beat), Math.max(0, (next - ctx.currentTime) * 1000)))
        next += 60 / settings.current.tempo
        count++
      }
      if (lights.length > 20) lights.splice(0, 10)
    }, 25)
    return () => {
      clearInterval(timer)
      lights.forEach(clearTimeout)
      setActive(-1)
    }
  }, [running])

  const tapTempo = () => {
    const now = performance.now()
    taps.current = [...taps.current.filter((tap) => now - tap < 4000), now]
    const count = taps.current.length
    if (count < 2) return
    const measured = Math.round((60000 * (count - 1)) / (now - taps.current[0]))
    onTempo(Math.max(MIN_TEMPO, Math.min(MAX_TEMPO, measured)))
  }

  return (
    <>
      <p><span className="big">{tempo}</span> bpm</p>
      <input
        type="range"
        min={MIN_TEMPO}
        max={MAX_TEMPO}
        aria-label="Tempo"
        value={tempo}
        onChange={(event) => onTempo(Number(event.target.value))}
      />
      <div className="beats">
        {Array.from({ length: beats }, (_, i) => (
          <i key={i} className={i === active ? 'on' : undefined} />
        ))}
      </div>
      <div className="row">
        <button type="button" className="btn main" onClick={() => setRunning(!running)}>
          {running ? 'Arrêter' : 'Démarrer'}
        </button>
        <label>
          Temps
          <select value={beats} onChange={(event) => onBeats(Number(event.target.value))}>
            {BEATS_PER_BAR.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <button type="button" className="btn" onClick={tapTempo}>Taper le tempo</button>
      </div>
    </>
  )
}
