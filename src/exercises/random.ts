export const pick = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)]

export const shuffle = <T,>(items: readonly T[]): T[] =>
  items
    .map((item) => ({ item, order: Math.random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ item }) => item)

/** Tire un élément au hasard, avec plus de chances pour ceux de grand poids. */
export function pickWeighted<T>(items: readonly T[], weight: (item: T) => number): T {
  const weights = items.map(weight)
  let rest = Math.random() * weights.reduce((sum, value) => sum + value, 0)
  return items[Math.max(0, weights.findIndex((value) => (rest -= value) < 0))]
}
