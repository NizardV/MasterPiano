import { parseScore } from '../music/notation'
import { toMidi } from '../music/theory'
import { light, mark } from '../state/keyboard'
import { createStore } from '../state/store'

type Sound = { gain: GainNode; oscillators: OscillatorNode[]; end: number }

/** Exemple en cours de lecture et position atteinte, en noires : les portées le suivent. */
const playback = createStore<{ source: string; time: number } | null>(null)
export const usePlaybackTime = (source: string) =>
  playback.useSelected((state) => (state?.source === source ? state.time : null))

let context: AudioContext | undefined
let output: GainNode
let sounds: Sound[] = []
let timers: ReturnType<typeof setTimeout>[] = []

/** À appeler après un geste : les navigateurs refusent le son avant. */
export function audio(): AudioContext {
  if (!context) {
    context = new AudioContext()
    const compressor = context.createDynamicsCompressor()
    output = context.createGain()
    output.gain.value = 0.55
    output.connect(compressor)
    compressor.connect(context.destination)
  }
  if (context.state === 'suspended') context.resume().catch(() => {})
  return context
}

/** Vrai pendant que l'application joue : le micro ne doit pas s'écouter lui-même. */
export const isPlaying = () => sounds.some((sound) => sound.end > audio().currentTime)

const HARMONICS = [1, 0.5, 0.28, 0.16, 0.08, 0.05]

export function tone(midi: number, at = 0, duration = 1.2) {
  const ctx = audio()
  const start = Math.max(at, ctx.currentTime)
  const frequency = 440 * 2 ** ((midi - 69) / 12)
  const decay = Math.max(0.9, 3.6 - (midi - 36) / 20)

  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(Math.min(9000, frequency * 9), start)
  filter.frequency.exponentialRampToValueAtTime(Math.max(300, frequency * 2), start + decay)

  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(0.32, start + 0.004)
  gain.gain.exponentialRampToValueAtTime(0.1, start + 0.35)
  gain.gain.exponentialRampToValueAtTime(0.0006, start + Math.max(duration + 0.25, 0.5) + (duration > 1 ? decay * 0.4 : 0))

  const end = start + duration + decay * 0.5 + 0.3
  const oscillators = HARMONICS.map((level, i) => {
    const rank = i + 1
    const oscillator = ctx.createOscillator()
    const volume = ctx.createGain()
    // Les cordes d'un piano sont légèrement inharmoniques.
    oscillator.frequency.value = frequency * rank * Math.sqrt(1 + 0.0003 * rank * rank)
    volume.gain.value = level
    oscillator.connect(volume)
    volume.connect(filter)
    oscillator.start(start)
    oscillator.stop(end)
    return oscillator
  })
  filter.connect(gain)
  gain.connect(output)
  sounds.push({ gain, oscillators, end })
  sounds = sounds.filter((sound) => sound.end > ctx.currentTime)
}

export function click(at: number, strong: boolean) {
  const ctx = audio()
  const oscillator = ctx.createOscillator()
  const gain = ctx.createGain()
  oscillator.frequency.value = strong ? 1700 : 1150
  gain.gain.setValueAtTime(0.35, at)
  gain.gain.exponentialRampToValueAtTime(0.001, at + 0.05)
  oscillator.connect(gain)
  gain.connect(output)
  oscillator.start(at)
  oscillator.stop(at + 0.06)
}

/** Action différée, annulée par stop(). */
export const later = (action: () => void, ms: number) => void timers.push(setTimeout(action, ms))

/** Coupe le son, annule les actions différées et éteint le clavier. */
export function stop() {
  timers.forEach(clearTimeout)
  timers = []
  for (const { gain, oscillators } of sounds) {
    const now = audio().currentTime
    gain.gain.cancelScheduledValues(0)
    gain.gain.setTargetAtTime(0, now, 0.03)
    oscillators.forEach((oscillator) => oscillator.stop(now + 0.2))
  }
  sounds = []
  light([])
  if (playback.get()) playback.set(null)
}

/** Joue un exemple et, sauf demande contraire, allume les touches. */
export function play(source: string, tempo = 84, showKeys = true) {
  stop()
  const start = audio().currentTime + 0.08
  const beat = 60 / tempo
  const voices = parseScore(source)
  playback.set({ source, time: -1 })
  for (const time of new Set(voices.flatMap(({ events }) => events.map((event) => event.time)))) {
    later(() => playback.set({ source, time }), 80 + time * beat * 1000)
  }
  later(() => playback.set(null), 80 + Math.max(...voices.map(({ end }) => end)) * beat * 1000)
  for (const { events } of voices) {
    for (const event of events) {
      for (const note of event.notes) {
        const midi = toMidi(note)
        tone(midi, start + event.time * beat, event.beats * beat * 0.95)
        if (!showKeys) continue
        later(() => mark(midi, 'lit', true), 80 + event.time * beat * 1000)
        later(() => mark(midi, 'lit', false), 80 + (event.time + event.beats * 0.92) * beat * 1000)
      }
    }
  }
}
