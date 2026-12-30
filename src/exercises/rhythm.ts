/**
 * Compare des frappes au rythme attendu (en secondes depuis le premier temps).
 * `offset` est l'écart moyen des frappes justes, en millisecondes : positif quand elles sont en retard.
 */
export function gradeTaps(expected: number[], taps: number[], beat: number) {
  const tolerance = Math.min(0.15, beat * 0.22)
  const extra = [...taps]
  let hits = 0
  let drift = 0
  for (const moment of expected) {
    const index = extra.findIndex((tap) => Math.abs(tap - moment) <= tolerance)
    if (index < 0) continue
    drift += extra[index] - moment
    extra.splice(index, 1)
    hits++
  }
  return {
    hits,
    extra: extra.length,
    offset: hits ? Math.round((drift / hits) * 1000) : 0,
    success: hits === expected.length && extra.length === 0,
  }
}

export function describeTaps(expectedCount: number, tapCount: number, grade: ReturnType<typeof gradeTaps>): string {
  if (!tapCount) return 'Aucune frappe reçue. Relance quand tu es prêt·e.'
  const { hits, extra, offset, success } = grade
  const s = (count: number) => (count > 1 ? 's' : '')
  const parts = [
    `${hits} frappe${s(hits)} juste${s(hits)} sur ${expectedCount}${extra ? `, ${extra} en trop ou décalée${s(extra)}` : ''}.`,
  ]
  if (success) parts.push('Rythme réussi.')
  if (offset > 35) parts.push(`Tu es en retard d’environ ${offset} ms.`)
  if (offset < -35) parts.push(`Tu es en avance d’environ ${-offset} ms.`)
  return parts.join(' ')
}
