/**
 * Hauteur d'un son par la méthode YIN : cherche le plus petit décalage auquel le signal se ressemble.
 * Renvoie la fréquence (0 si aucune note nette) et le volume.
 */
export function detectPitch(samples: Float32Array, sampleRate: number): { frequency: number; volume: number } {
  let sum = 0
  for (const value of samples) sum += value * value
  const volume = Math.sqrt(sum / samples.length)
  if (volume < 0.008) return { frequency: 0, volume }

  const half = samples.length >> 1
  const maxLag = Math.min(half, Math.floor(sampleRate / 60))
  const minLag = Math.floor(sampleRate / 2200)
  const difference = new Float32Array(maxLag + 1)
  let total = 0
  for (let lag = 1; lag <= maxLag; lag++) {
    let value = 0
    for (let i = 0; i < half; i += 2) {
      const delta = samples[i] - samples[i + lag]
      value += delta * delta
    }
    total += value
    difference[lag] = total ? (value * lag) / total : 1
  }

  for (let lag = minLag; lag < maxLag; lag++) {
    if (difference[lag] >= 0.13) continue
    while (lag + 1 < maxLag && difference[lag + 1] < difference[lag]) lag++
    const [before, here, after] = [difference[lag - 1], difference[lag], difference[lag + 1]]
    const curve = before + after - 2 * here
    // Une parabole affine le décalage entre deux échantillons.
    return { frequency: sampleRate / (lag + (curve ? (before - after) / (2 * curve) : 0)), volume }
  }
  return { frequency: 0, volume }
}

export const frequencyToMidi = (frequency: number) => Math.round(69 + 12 * Math.log2(frequency / 440))
