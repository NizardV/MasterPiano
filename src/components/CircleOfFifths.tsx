import { frenchName, keyAccidentals, majorKey, minorKey } from '../music/theory'

const ORDER = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F']
/** Même touche, autre écriture. */
const SAME_SECTOR: Record<string, string> = { 'C#': 'Db', Gb: 'F#' }

const accidentalsAt = (position: number) => (position < 7 ? position : position - 12)
const point = (radius: number, angle: number) => [radius * Math.sin(angle), -radius * Math.cos(angle)]
const at = (radius: number, angle: number) => point(radius, angle).map((value) => value.toFixed(1)).join(' ')

function sectorPath(position: number) {
  const from = ((position - 0.5) * Math.PI) / 6
  const to = ((position + 0.5) * Math.PI) / 6
  return `M${at(146, from)}A146 146 0 0 1 ${at(146, to)}L${at(62, to)}A62 62 0 0 0 ${at(62, from)}z`
}

export function CircleOfFifths({ root, onSelect }: { root: string; onSelect: (root: string) => void }) {
  const selected = ORDER.indexOf(SAME_SECTOR[root] ?? root)
  const accidentals = root === 'Gb' ? -6 : accidentalsAt(selected)
  const count = Math.abs(accidentals)
  const sharps = accidentals > 0
  const altered = keyAccidentals(accidentals).map((letter) => frenchName(letter).toLowerCase() + (sharps ? '♯' : '♭'))
  const signature = count
    ? `${count} ${sharps ? 'dièse' : 'bémol'}${count > 1 ? 's' : ''} (${altered.join(', ')})`
    : 'aucune altération'

  return (
    <>
      <svg id="circle" viewBox="-150 -150 300 300" role="group" aria-label="Cycle des quintes">
        {ORDER.map((key, position) => {
          const angle = (position * Math.PI) / 6
          const [x, y] = point(120, angle)
          const [minorX, minorY] = point(84, angle)
          const distance = (position - selected + 12) % 12
          const neighbour = distance === 1 || distance === 11
          return (
            <g
              key={key}
              tabIndex={0}
              role="button"
              aria-label={`${frenchName(key)} majeur`}
              aria-pressed={distance === 0}
              className={distance === 0 ? 'sel' : neighbour ? 'near' : undefined}
              onClick={() => onSelect(key)}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' && event.key !== ' ') return
                event.preventDefault()
                onSelect(key)
              }}
            >
              <path d={sectorPath(position)} />
              <text x={x} y={y + 6} fontSize={key === 'F#' ? 13 : 17}>
                {key === 'F#' ? 'Fa♯/Sol♭' : frenchName(key)}
              </text>
              <text x={minorX} y={minorY + 5} fontSize={13}>{frenchName(minorKey(accidentalsAt(position)))}m</text>
            </g>
          )
        })}
      </svg>
      <p className="spaced">
        {frenchName(majorKey(accidentals))} majeur et {frenchName(minorKey(accidentals)).toLowerCase()} mineur :{' '}
        {signature}. En jaune, les tonalités voisines.
      </p>
    </>
  )
}
