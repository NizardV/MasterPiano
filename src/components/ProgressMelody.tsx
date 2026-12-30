import { useLayoutEffect, useRef, type CSSProperties } from 'react'
import { lessons, units } from '../lessons'
import { isDone, useProgress } from '../state/progress'

const STEP = 26
const GAP = 14
/** Hauteurs d'une petite mélodie, en demi-interlignes depuis la ligne du bas. */
const MELODY = [0, 2, 4, 3, 5, 7, 6, 4, 2, 3, 5, 4, 6, 8, 7, 5, 4, 2, 1, 3, 5, 6, 4, 5, 7, 8, 6, 5, 3, 4, 2, 4]

/** Une note par leçon, une mesure par thème : la portée se remplit à mesure qu'on avance. */
export function ProgressMelody() {
  const progress = useProgress()
  const next = lessons.find((lesson) => !isDone(progress, lesson.id))
  const done = lessons.filter((lesson) => isDone(progress, lesson.id)).length
  const width = lessons.length * STEP + units.length * GAP
  const xOf = (index: number, unit: number) => 16 + index * STEP + unit * GAP
  // Sur téléphone, la mélodie dépasse l'écran : elle s'ouvre sur la prochaine leçon.
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const note = box.current?.querySelector('.next')?.getBoundingClientRect()
    if (box.current && note) box.current.scrollLeft += note.left - box.current.clientWidth / 2
  }, [])
  return (
    <div className="melody" ref={box}>
    <svg viewBox={`0 -14 ${width} 72`} role="img" aria-label={`${done} leçons acquises sur ${lessons.length}`}>
      {[0, 1, 2, 3, 4].map((line) => (
        <path key={line} d={`M0 ${line * 10}H${width}`} className="line" />
      ))}
      {units.map((unit, unitIndex) => (
        <g key={unit.title}>
          {unit.lessons.map((lesson) => {
            const { id } = lesson
            const index = lessons.indexOf(lesson)
            const x = xOf(index, unitIndex)
            const y = 40 - MELODY[index % MELODY.length] * 5
            const state = isDone(progress, id) ? 'done' : id === next?.id ? 'next' : ''
            return (
              <g key={id} className={state} style={{ '--i': index } as CSSProperties}>
                <path d={y < 20 ? `M${x - 6} ${y}v30` : `M${x + 6} ${y}v-30`} />
                <ellipse cx={x} cy={y} rx={6.6} ry={4.6} transform={`rotate(-20 ${x} ${y})`} />
              </g>
            )
          })}
          <path d={`M${xOf(lessons.indexOf(unit.lessons[unit.lessons.length - 1]) + 1, unitIndex) - 6} 0V40`} className="line" />
        </g>
      ))}
    </svg>
    </div>
  )
}
