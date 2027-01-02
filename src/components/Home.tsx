import { useLayoutEffect, type CSSProperties } from 'react'
import { lessons, units } from '../lessons'
import type { Lesson as LessonData } from '../lessons/types'
import { frenchName, identifyChord, spellKey } from '../music/theory'
import { MIDDLE_C, resetPlayed, usePlayed } from '../state/keyboard'
import { isDone, useProgress } from '../state/progress'
import { Icon } from './Icon'
import { ProgressMelody } from './ProgressMelody'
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

function UnitCount({ lessons: list }: { lessons: LessonData[] }) {
  const progress = useProgress()
  const count = list.filter((lesson) => isDone(progress, lesson.id)).length
  return (
    <p className={count === list.length ? 'count full' : 'count'}>
      <i style={{ '--part': count / list.length } as CSSProperties} />
      {count} sur {list.length}
    </p>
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
              <Icon name="arrow" />
            </a>
          </div>
          <LiveStaff />
          <ProgressMelody />
        </div>
      </section>
      <div className="wrap">
        {units.map((unit) => (
          <section className="unit" key={unit.title}>
            <div>
              <h2>{unit.title}</h2>
              <p>{unit.description}</p>
              <UnitCount lessons={unit.lessons} />
            </div>
            <ul>
              {unit.lessons.map(({ id, title }) => {
                const acquired = isDone(progress, id)
                return (
                  <li key={id} className={id === next?.id ? 'next' : undefined}>
                    <a href={`#${id}`}>
                      <span className={acquired ? 'dot f' : 'dot'} role="img" aria-label={acquired ? 'Acquise' : 'À faire'} />
                      <span>{title}</span>
                      {id === next?.id && <em>À suivre</em>}
                      <Icon name="arrow" />
                    </a>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
        <footer>Projet personnel gratuit, sans lien avec l’application MasterPiano.</footer>
      </div>
    </>
  )
}
