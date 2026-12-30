import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { pressNote } from '../audio/input'
import { frenchName, spellKey } from '../music/theory'
import {
  HIGHEST_KEY,
  LOWEST_KEY,
  MIDDLE_C,
  center,
  onCenter,
  useKeys,
  usePlayed,
  type KeyState,
} from '../state/keyboard'

const isBlack = (midi: number) => [1, 3, 6, 8, 10].includes(midi % 12)
const MIDIS = Array.from({ length: HIGHEST_KEY - LOWEST_KEY + 1 }, (_, i) => LOWEST_KEY + i)
const WHITE_COUNT = MIDIS.filter((midi) => !isBlack(midi)).length
const START = MIDDLE_C + 5

/** Position des touches sur le clavier de l'ordinateur, quelle que soit la langue. */
const COMPUTER_KEYS: Record<string, number> = {
  KeyA: 60, KeyW: 61, KeyS: 62, KeyE: 63, KeyD: 64, KeyF: 65, KeyT: 66, KeyG: 67, KeyY: 68, KeyH: 69, KeyU: 70,
  KeyJ: 71, KeyK: 72,
}

const Key = memo(function Key({ midi, state }: { midi: number; state?: KeyState }) {
  const name = frenchName(spellKey(midi))
  const black = isBlack(midi)
  const classes = [black ? 'b' : 'w', midi === MIDDLE_C && 'mid', state?.lit && 'lit', state?.good && 'good', state?.bad && 'bad']
  const whitesBefore = MIDIS.filter((other) => other < midi && !isBlack(other)).length
  return (
    <button
      type="button"
      className={classes.filter(Boolean).join(' ')}
      tabIndex={-1}
      data-midi={midi}
      aria-label={name}
      style={black ? { left: `${(whitesBefore / WHITE_COUNT) * 100}%` } : undefined}
    >
      <i>{state?.finger}</i>
      {!black && <span>{name}</span>}
    </button>
  )
})

export function Keyboard({ hidden }: { hidden: boolean }) {
  const keys = useKeys()
  const { status } = usePlayed()
  const [showNames, setShowNames] = useState(true)
  const [folded, setFolded] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    onCenter((midi) => {
      const box = scroller.current
      const key = box?.querySelector<HTMLElement>(`[data-midi="${midi}"]`)
      if (box && key) box.scrollLeft = key.offsetLeft - box.clientWidth / 2
    })
  }, [])
  useLayoutEffect(() => {
    if (!folded && !hidden) center(START)
  }, [folded, hidden])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
      if (event.target instanceof Element && event.target.closest('input, select')) return
      if (document.querySelector('dialog[open]')) return
      const midi = COMPUTER_KEYS[event.code]
      if (midi) pressNote(midi)
    }
    addEventListener('keydown', onKeyDown)
    return () => removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <section id="dock" aria-label="Clavier" hidden={hidden}>
      <div className="row">
        <span id="status" aria-live="polite">
          <b key={status}>{status}</b>
        </span>
        <span>
          <button type="button" aria-pressed={showNames} onClick={() => setShowNames(!showNames)}>
            {showNames ? 'Noms des notes' : 'Afficher les noms'}
          </button>
          <button type="button" aria-expanded={!folded} onClick={() => setFolded(!folded)}>
            {folded ? 'Afficher le clavier' : 'Replier'}
          </button>
        </span>
      </div>
      <div id="keys" ref={scroller} hidden={folded}>
        <div
          id="kb"
          className={showNames ? undefined : 'mute'}
          onPointerDown={(event) => {
            const key = (event.target as Element).closest<HTMLElement>('[data-midi]')
            if (key) pressNote(Number(key.dataset.midi))
          }}
          // Glisser à la souris joue un glissando ; au doigt, le geste fait défiler le clavier.
          onPointerOver={(event) => {
            if (event.pointerType !== 'mouse' || event.buttons !== 1) return
            const key = (event.target as Element).closest<HTMLElement>('[data-midi]')
            if (key && !key.contains(event.relatedTarget as Node | null)) pressNote(Number(key.dataset.midi))
          }}
          onContextMenu={(event) => event.preventDefault()}
        >
          {MIDIS.map((midi) => (
            <Key key={midi} midi={midi} state={keys[midi]} />
          ))}
        </div>
      </div>
    </section>
  )
}
