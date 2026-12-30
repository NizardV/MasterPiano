import { Fragment, createElement, memo, useEffect, useMemo, useRef, type ReactElement, type SVGProps } from 'react'
import { usePlaybackTime } from '../audio/player'
import { parseScore, type ScoreEvent } from '../music/notation'
import { ACCIDENTALS, letterOf, staffIndex, type Note } from '../music/theory'

type Clef = 'sol' | 'fa'
export type StaffProps = {
  /** Voir music/notation.ts. Deux voix séparées par « // » donnent un système de piano. */
  notes: string
  clef?: Clef
  /** Nombre de dièses, négatif pour des bémols. */
  keySignature?: number
  time?: string
  /** Un mot par colonne ; « ~ » vaut une espace. */
  labels?: string
}

type PlaybackProps = {
  /** Exemple plus long dont cette portée montre une partie, à partir de `from` noires. */
  playedWithin?: { source: string; from: number }
  /** Colore les notes après une réponse. */
  verdict?: 'right' | 'wrong'
}

const STAVE_GAP = 90
const SCALE = 1.25
/** Rang (voir staffIndex) de la ligne du bas. */
const BOTTOM_LINE = { sol: 30, fa: 18 }
const SHARP_POSITIONS = [38, 35, 39, 36, 33, 37, 34]
const FLAT_POSITIONS = [34, 37, 33, 36, 32, 35, 31]
const RESTS: Record<number, string> = { 4: '𝄽', 8: '𝄾', 16: '𝄿' }

function Glyph({ size, ...props }: SVGProps<SVGTextElement> & { size: number }) {
  return <text fontSize={size} fontFamily="'Noto Music','Segoe UI Symbol',serif" {...props} />
}

const Line = (props: SVGProps<SVGPathElement>) => <path stroke="currentColor" {...props} />
const Shape = (props: SVGProps<SVGPathElement>) => <path fill="currentColor" {...props} />
const Dot = (props: SVGProps<SVGCircleElement>) => <circle r={2} fill="currentColor" {...props} />

type BeamNote = { stemX: number; noteY: number; stemEnd: number; figure: number; triplet: boolean }

function draw({ notes, clef = 'sol', keySignature = 0, time = '', labels }: StaffProps, playing: number | null) {
  const voices = parseScore(notes)
  const grand = voices.length > 1
  const clefs: Clef[] = grand ? ['sol', 'fa'] : [clef]
  const height = (grand ? STAVE_GAP : 0) + 40
  const shapes: ReactElement[] = []
  let top = -22
  let bottom = height + 22
  let x = 52

  const yOf = (stave: number, index: number) => stave * STAVE_GAP + 40 - (index - BOTTOM_LINE[clefs[stave]]) * 5

  // Armure
  const sharps = keySignature > 0
  const positions = (sharps ? SHARP_POSITIONS : FLAT_POSITIONS).slice(0, Math.abs(keySignature))
  clefs.forEach((staveClef, stave) =>
    positions.forEach((position, i) =>
      shapes.push(
        <Glyph size={23} x={x + i * 10} y={yOf(stave, position - (staveClef === 'fa' ? 14 : 0)) + (sharps ? 6 : 5)}>
          {ACCIDENTALS[sharps ? 1 : -1]}
        </Glyph>,
      ),
    ),
  )
  x += positions.length * 10 + (positions.length ? 8 : 0)

  // Mesure
  if (time) {
    clefs.forEach((_, stave) =>
      time.split('/').forEach((digit, i) =>
        shapes.push(
          <text
            x={x + 8}
            y={stave * STAVE_GAP + 18 + i * 20}
            fontSize={25}
            fontWeight={700}
            fontFamily="Bodoni Moda,serif"
            style={{ fontVariationSettings: "'opsz' 6" }}
            textAnchor="middle"
          >
            {digit}
          </text>,
        ),
      ),
    )
    x += 30
  }
  x += 12

  // Une colonne par instant : les deux mains restent alignées.
  const keyAlter = (step: number) => {
    const rank = (sharps ? 'FCGDAEB' : 'BEADGCF').indexOf(letterOf(step))
    return rank < Math.abs(keySignature) ? Math.sign(keySignature) : 0
  }
  const times = [...new Set(voices.flatMap((voice) => voice.events.map((event) => event.time)))].sort((a, b) => a - b)
  const bars = new Set(voices.flatMap((voice) => voice.bars))
  const columns = new Map<number, number>()
  const accidentals = new Map<Note, string>()
  // Une altération vaut jusqu'à la barre de mesure.
  let inBar = voices.map(() => new Map<number, number>())
  times.forEach((moment, i) => {
    if (bars.has(moment) && moment > 0) {
      shapes.push(<Line d={`M${x - 8} 0V${height}`} />)
      x += 12
      inBar = voices.map(() => new Map())
    }
    voices.forEach((voice, stave) => {
      for (const event of voice.events.filter((other) => other.time === moment)) {
        for (const note of event.notes) {
          const index = staffIndex(note)
          if ((inBar[stave].get(index) ?? keyAlter(note.step)) === note.alter) continue
          accidentals.set(note, note.alter ? ACCIDENTALS[note.alter] : '♮')
          inBar[stave].set(index, note.alter)
        }
      }
    })
    const hasAccidental = voices.some((voice) =>
      voice.events.some((event) => event.time === moment && event.notes.some((note) => accidentals.has(note))),
    )
    x += hasAccidental ? 12 : 0
    columns.set(moment, x)
    x += 30 + Math.min(26, ((times[i + 1] ?? voices[0].end) - moment) * 9)
  })

  const drawRest = (event: ScoreEvent, stave: number, cx: number) => {
    const y = stave * STAVE_GAP
    if (event.figure < 3) shapes.push(<Shape d={`M${cx - 6} ${y + (event.figure === 1 ? 10 : 15)}h13v5h-13z`} />)
    else shapes.push(<Glyph size={34} x={cx - 5} y={y + 30}>{RESTS[event.figure]}</Glyph>)
    if (event.dotted) shapes.push(<Dot cx={cx + 12} cy={y + 15} />)
  }

  const drawBeam = (group: BeamNote[]) => {
    const beamY = Math.min(...group.map((note) => note.stemEnd))
    const first = group[0]
    const last = group[group.length - 1]
    for (const note of group) shapes.push(<Line d={`M${note.stemX} ${note.noteY - 1}V${beamY}`} strokeWidth={1.5} />)
    shapes.push(<Shape d={`M${first.stemX - 0.7} ${beamY}H${last.stemX + 0.7}v5H${first.stemX - 0.7}z`} />)
    group.forEach((note, i) => {
      if (note.figure !== 16) return
      const neighbour =
        group[i + 1]?.figure === 16 ? group[i + 1].stemX : group[i - 1]?.figure === 16 ? note.stemX : note.stemX - 8
      const [from, to] = [Math.min(note.stemX, neighbour), Math.max(note.stemX, neighbour)]
      shapes.push(<Shape d={`M${from} ${beamY + 8}H${to}v4H${from}z`} />)
    })
    if (first.triplet) {
      shapes.push(
        <text x={(first.stemX + last.stemX) / 2} y={beamY - 5} fontSize={14} fontWeight={700} textAnchor="middle">
          3
        </text>,
      )
      top = Math.min(top, beamY - 20)
    }
  }

  voices.forEach((voice, stave) => {
    const bottomLine = BOTTOM_LINE[clefs[stave]]
    let beam: BeamNote[] = []
    for (const event of voice.events) {
      const column = columns.get(event.time)!
      if (event.rest) {
        drawRest(event, stave, column)
        continue
      }
      const indexes = event.notes.map(staffIndex)
      const ys = indexes.map((index) => yOf(stave, index))
      const highest = Math.min(...ys)
      const lowest = Math.max(...ys)
      const sounding = playing !== null && event.time <= playing + 0.001 && playing < event.time + event.beats - 0.001
      const beamed = event.joined || beam.length > 0
      const stemDown = !beamed && (highest + lowest) / 2 < stave * STAVE_GAP + 20

      event.notes.forEach((note, i) => {
        const index = indexes[i]
        const cy = ys[i]
        // Deux notes voisines ne tiennent pas l'une sur l'autre.
        const cx = column + (indexes.includes(index - 1) && !indexes.includes(index - 2) ? 12 : 0)
        const ledger = (position: number) => <Line d={`M${cx - 11} ${yOf(stave, position)}h22`} />
        for (let position = bottomLine - 2; position >= index; position -= 2) shapes.push(ledger(position))
        for (let position = bottomLine + 10; position <= index; position += 2) shapes.push(ledger(position))
        const hollow = event.figure < 3
        shapes.push(
          <ellipse
            className={sounding ? 'note on' : 'note'}
            cx={cx}
            cy={cy}
            rx={6.6}
            ry={4.6}
            transform={`rotate(-20 ${cx} ${cy})`}
            fill={hollow ? 'none' : 'currentColor'}
            strokeWidth={hollow ? 2.2 : undefined}
            stroke="currentColor"
          />,
        )
        if (event.dotted) shapes.push(<Dot cx={cx + 12} cy={cy - (index % 2 === bottomLine % 2 ? 3 : 0)} />)
        const accidental = accidentals.get(note)
        if (accidental) shapes.push(<Glyph size={23} x={column - 21} y={cy + 6}>{accidental}</Glyph>)
      })

      top = Math.min(top, highest - 42)
      bottom = Math.max(bottom, lowest + 16)
      if (event.figure === 1) continue

      const stemX = stemDown ? column - 6 : column + 6
      const stemEnd = stemDown ? lowest + 34 : highest - 34
      if (stemDown) bottom = Math.max(bottom, stemEnd + 6)
      if (beamed) {
        beam.push({ stemX, noteY: lowest, stemEnd, figure: event.figure, triplet: event.triplet })
        if (!event.joined) {
          drawBeam(beam)
          beam = []
        }
        continue
      }
      shapes.push(<Line d={`M${stemX} ${stemDown ? highest + 1 : lowest - 1}V${stemEnd}`} strokeWidth={1.5} />)
      const flags = event.figure > 4 ? Math.log2(event.figure / 4) : 0
      for (let flag = 0; flag < flags; flag++) {
        const way = stemDown ? -1 : 1
        shapes.push(
          <Shape
            d={`M${stemX} ${stemEnd + way * flag * 8}q2 ${way * 9} 9 ${way * 13}q3 ${way * 5} 0 ${way * 11}q0 ${-way * 9} -9 ${-way * 13}z`}
          />,
        )
      }
    }
  })

  if (labels) {
    const words = labels.split(' ')
    times.forEach((moment, i) => {
      if (!words[i]) return
      shapes.push(
        <text x={columns.get(moment)} y={bottom + 14} fontSize={13} fontWeight={600} textAnchor="middle">
          {words[i].replace(/~/g, ' ')}
        </text>,
      )
    })
    bottom += 20
  }

  // Lignes, clés et accolade
  const width = x + 4
  clefs.forEach((staveClef, stave) => {
    const y = stave * STAVE_GAP
    for (let line = 0; line < 5; line++) shapes.push(<Line d={`M4 ${y + line * 10}H${width}`} strokeWidth={0.9} />)
    shapes.push(
      <Glyph size={40} x={9} y={y + (staveClef === 'sol' ? 30 : 37)}>
        {staveClef === 'sol' ? '𝄞' : '𝄢'}
      </Glyph>,
    )
  })
  shapes.push(<Line d={`M${width} 0V${height}${grand ? `M4 0V${height}` : ''}`} strokeWidth={1.6} />)
  if (grand) {
    shapes.push(
      <Shape d="M1 0q-9 20 -4 42q3 14 -4 23q7 9 4 23q-5 22 4 42q-14 -18 -9 -42q3 -14 -5 -23q8 -9 5 -23q-5 -24 9 -42z" />,
    )
  }
  const left = grand ? -14 : 0
  return { shapes, columns, viewBox: [left, top, width + 4 - left, bottom - top] }
}

export const Staff = memo(function Staff({ playedWithin, verdict, ...props }: StaffProps & PlaybackProps) {
  const { notes, clef, keySignature, time, labels } = props
  const played = usePlaybackTime(playedWithin?.source ?? notes)
  const playing = played === null ? null : played - (playedWithin?.from ?? 0)
  const { shapes, columns, viewBox } = useMemo(
    () => draw({ notes, clef, keySignature, time, labels }, playing),
    [notes, clef, keySignature, time, labels, playing],
  )

  // Une portée plus large que l'écran défile pour garder la note jouée visible.
  const svg = useRef<SVGSVGElement>(null)
  const column = playing === null ? undefined : columns.get(playing)
  useEffect(() => {
    const box = svg.current?.closest('.scroll')
    if (!box || column === undefined || box.scrollWidth <= box.clientWidth) return
    box.scrollTo({ left: column * SCALE - box.clientWidth / 2, behavior: 'smooth' })
  }, [column])

  return (
    <svg
      ref={svg}
      className={verdict}
      viewBox={viewBox.join(' ')}
      width={viewBox[2] * SCALE}
      height={viewBox[3] * SCALE}
      fill="currentColor"
      role="img"
      aria-label="Portée"
    >
      {createElement(Fragment, null, ...shapes)}
    </svg>
  )
})
