import { useState } from 'react'
import { EXERCISES, RHYTHM, type ExerciseId } from '../exercises/definitions'
import { saveLevel, savedLevel } from '../state/levels'
import { Rhythm } from './Rhythm'
import { Series } from './Series'

export function ExercisePage({ id }: { id: ExerciseId }) {
  const { title, levels } = id === 'rythme' ? RHYTHM : EXERCISES[id]
  const [level, setLevel] = useState(() => savedLevel(id, levels.length))
  const [run, setRun] = useState(0)
  const changeLevel = (next: number) => {
    setLevel(next)
    saveLevel(id, next)
  }
  const key = `${level}-${run}`
  return (
    <div className="wrap play">
      <a href="#exercices">Exercices</a>
      <div className="row exercise-title">
        <h2>{title}</h2>
      </div>
      <div className="levels" role="radiogroup" aria-label="Niveau">
        {levels.map((name, i) => (
          <label key={name}>
            <input type="radio" name="level" checked={i === level} onChange={() => changeLevel(i)} />
            {name}
          </label>
        ))}
      </div>
      {id === 'rythme' ? (
        <Rhythm key={key} level={level} />
      ) : (
        <Series key={key} id={id} level={level} onRestart={() => setRun(run + 1)} />
      )}
    </div>
  )
}
