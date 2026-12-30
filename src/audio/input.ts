import { flash, showPlayed } from '../state/keyboard'
import { createStore } from '../state/store'
import { detectPitch, frequencyToMidi } from './pitch'
import { audio, isPlaying, tone } from './player'

const listeners = new Set<(midi: number) => void>()
export function onNote(listener: (midi: number) => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** Une note jouée, d'où qu'elle vienne. Un vrai piano sonne déjà : pas besoin d'ajouter le son. */
export function pressNote(midi: number, withSound = true) {
  if (withSound) tone(midi, 0, 1.1)
  flash(midi, 'lit', 260)
  showPlayed(midi)
  listeners.forEach((listener) => listener(midi))
}

const connection = createStore({ label: 'Mon piano', message: '', micActive: false, connected: false })
export const useConnection = connection.use
const update = (change: Partial<ReturnType<typeof connection.get>>) => connection.set({ ...connection.get(), ...change })

let stream: MediaStream | null = null

export async function toggleMic() {
  if (stream) {
    stream.getTracks().forEach((track) => track.stop())
    stream = null
    update({ micActive: false, connected: false, label: 'Mon piano', message: 'Micro coupé.' })
    return
  }
  try {
    audio()
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    })
    update({
      micActive: true,
      connected: true,
      label: 'Micro actif',
      message: 'Micro actif. Joue une note : elle doit s’allumer sur le clavier.',
    })
    listen(stream)
  } catch (error) {
    stream = null
    const missing = error instanceof DOMException && error.name === 'NotFoundError'
    update({
      message: missing
        ? 'Aucun micro trouvé sur cet appareil.'
        : 'Le micro n’est pas disponible ici. Les touches à l’écran et le clavier de l’ordinateur fonctionnent toujours.',
    })
  }
}

function listen(current: MediaStream) {
  const ctx = audio()
  const source = ctx.createMediaStreamSource(current)
  const analyser = ctx.createAnalyser()
  analyser.fftSize = 4096
  source.connect(analyser)
  const samples = new Float32Array(4096)
  let previous = 0
  let repeats = 0
  let held = 0
  let previousVolume = 0

  const read = () => {
    if (stream !== current) {
      source.disconnect()
      return
    }
    setTimeout(read, 45)
    if (isPlaying()) return
    analyser.getFloatTimeDomainData(samples)
    const { frequency, volume } = detectPitch(samples, ctx.sampleRate)
    const midi = frequency ? frequencyToMidi(frequency) : 0
    // Une attaque plus forte est une nouvelle frappe, même sur la même touche.
    if (volume > previousVolume * 1.6 && volume > 0.015) held = 0
    previousVolume = volume
    if (!midi) {
      repeats = 0
      if (volume < 0.008) held = 0
      return
    }
    repeats = midi === previous ? repeats + 1 : 1
    previous = midi
    if ((repeats === 2 && midi !== held) || (repeats > 2 && !held)) {
      held = midi
      pressNote(midi, false)
    }
  }
  read()
}

export async function connectMidi() {
  try {
    const access = await navigator.requestMIDIAccess()
    const bind = () => {
      const names: string[] = []
      access.inputs.forEach((input) => {
        names.push(input.name ?? 'piano')
        input.onmidimessage = ({ data }) => {
          if (data && (data[0] & 240) === 144 && data[2]) pressNote(data[1], false)
        }
      })
      update(
        names.length
          ? { connected: true, label: 'Piano connecté', message: `Connecté : ${names.join(', ')}` }
          : { message: 'MIDI autorisé, mais aucun piano détecté. Branche-le et allume-le.' },
      )
    }
    access.onstatechange = bind
    bind()
  } catch {
    update({
      message:
        'Le MIDI n’est pas disponible ici, ou l’accès a été refusé. Autorise-le dans Chrome ou Edge, ou utilise le micro.',
    })
  }
}
