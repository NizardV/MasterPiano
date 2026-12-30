import { play, stop, usePlaybackTime } from '../audio/player'
import { Icon } from './Icon'

type Props = { source: string; tempo?: number; showKeys?: boolean; main?: boolean; label?: string; onPlay?: () => void }

/** Lance l'exemple, ou l'arrête s'il est en train de jouer. */
export function ListenButton({ source, tempo, showKeys, main, label = 'Écouter', onPlay }: Props) {
  const playing = usePlaybackTime(source) !== null
  const toggle = () => {
    if (playing) return stop()
    play(source, tempo, showKeys)
    onPlay?.()
  }
  return (
    <button type="button" className={`btn listen${main ? ' main' : ''}${playing ? ' playing' : ''}`} onClick={toggle}>
      <Icon name={playing ? 'stop' : 'play'} />
      {playing ? 'Arrêter' : label}
    </button>
  )
}
