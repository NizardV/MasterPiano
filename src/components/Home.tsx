import { useLayoutEffect } from 'react'
import { lessons, units } from '../lessons'
import { frenchName, identifyChord, spellKey } from '../music/theory'
import { MIDDLE_C, resetPlayed, usePlayed } from '../state/keyboard'
import { isDone, useProgress } from '../state/progress'
import { Staff } from './Staff'

const chord = (midis: number[]) => (midis.length ? `${midis.map(spellKey).join('+')}:1` : 'r:1')

/** Écrit sur la portée ce qui vient d'être joué. */
function LiveStaff() {
  const midis = [...usePlayed().midis].sort((a, b) => a - b)
  useLayoutEffect(resetPlayed, [])
  const name = identifyChord(midis)
  return (
    <div className="paper">
      <Staff
        notes={`${chord(midis.filter((midi) => midi >= MIDDLE_C))} // ${chord(midis.filter((midi) => midi < MIDDLE_C))}`}
      />
      <p>
        {midis.map((midi) => frenchName(spellKey(midi))).join(' · ')}
        {name && ` = ${name}`}
      </p>
    </div>
  )
}

export function Home() {
  const progress = useProgress()
  const done = lessons.filter((lesson) => isDone(progress, lesson.id)).length
  const next = lessons.find((lesson) => !isDone(progress, lesson.id))
  const plural = done > 1 ? 's' : ''
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div>
            <h1>La théorie musicale, les mains sur le clavier</h1>
            <p>
              {done
                ? `${done} leçon${plural} acquise${plural} sur ${lessons.length}.`
                : `${lessons.length} leçons, de la première touche aux modulations. Avance dans l’ordre ou choisis un thème.`}
            </p>
            <a className="btn" href={`#${next?.id ?? 'exercices'}`}>
              {next ? `${done ? 'Continuer' : 'Commencer'} : ${next.title}` : 'Tout est acquis : s’exercer'}
            </a>
          </div>
          <LiveStaff />
        </div>
      </section>
      <div className="wrap">
        {units.map((unit) => (
          <section className="unit" key={unit.title}>
            <div>
              <h2>{unit.title}</h2>
              <p>{unit.description}</p>
            </div>
            <ul>
              {unit.lessons.map(({ id, title }) => {
                const acquired = isDone(progress, id)
                return (
                  <li key={id}>
                    <a href={`#${id}`}>
                      <span className={acquired ? 'dot f' : 'dot'} role="img" aria-label={acquired ? 'Acquise' : 'À faire'} />
                      {title}
                    </a>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
    </>
  )
}
