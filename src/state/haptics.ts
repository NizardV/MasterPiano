/** Courte vibration sur téléphone : une pour une bonne réponse, deux pour une erreur. */
export function buzz(right: boolean) {
  // Sans geste préalable, le navigateur refuse la vibration.
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(right ? 18 : [30, 60, 30])
}
