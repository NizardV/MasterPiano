import { useSyncExternalStore } from 'react'

/** Petit état partagé hors de React : le son et le clavier le modifient sans passer par un composant. */
export function createStore<T>(initial: T) {
  let value = initial
  const listeners = new Set<() => void>()
  const subscribe = (listener: () => void) => {
    listeners.add(listener)
    return () => void listeners.delete(listener)
  }
  const get = () => value
  return {
    get,
    set(next: T) {
      value = next
      listeners.forEach((listener) => listener())
    },
    use: () => useSyncExternalStore(subscribe, get, get),
    /** Ne redessine le composant que si la valeur choisie change. */
    useSelected<S>(select: (state: T) => S) {
      const selected = () => select(value)
      return useSyncExternalStore(subscribe, selected, selected)
    },
  }
}
