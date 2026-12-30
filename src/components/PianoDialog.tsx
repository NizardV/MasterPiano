import type { RefObject } from 'react'
import { connectMidi, toggleMic, useConnection } from '../audio/input'

export function PianoDialog({ ref }: { ref: RefObject<HTMLDialogElement | null> }) {
  const { micActive, message } = useConnection()
  return (
    <dialog ref={ref} aria-labelledby="piano-title">
      <h2 id="piano-title">Jouer avec ton piano</h2>
      <p>
        <strong>Piano acoustique ou numérique : micro.</strong> L'application reconnaît une note à la fois. Pour un
        accord, joue ses notes l'une après l'autre.
      </p>
      <button type="button" className="btn main" onClick={toggleMic}>
        {micActive ? 'Couper le micro' : 'Activer le micro'}
      </button>
      <p className="spaced">
        <strong>Piano numérique : câble USB (MIDI).</strong> C'est plus précis, et les accords sont reconnus. Cela
        fonctionne dans Chrome ou Edge.
      </p>
      <button type="button" className="btn" onClick={connectMidi}>
        Connecter en MIDI
      </button>
      <p className="msg" aria-live="polite">{message}</p>
      <p>
        Sans piano, clique sur les touches ou utilise le clavier de l'ordinateur : Q S D F G H J K pour les blanches, Z E
        T Y U pour les noires (disposition AZERTY).
      </p>
      <form method="dialog">
        <button className="btn">Fermer</button>
      </form>
    </dialog>
  )
}
