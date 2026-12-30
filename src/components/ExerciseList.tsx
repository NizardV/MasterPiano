import { EXERCISE_LIST } from '../exercises/definitions'
import { ScoreRing } from './ScoreRing'
import { useScores } from '../state/progress'

export function ExerciseList() {
  const scores = useScores()
  return (
    <div className="wrap">
      <h1>Exercices</h1>
      <p className="spaced">
        Chaque série compte dix questions, cinq pour les gammes. Ce que tu rates revient plus souvent.
      </p>
      <div className="exs">
        {EXERCISE_LIST.map(({ id, title, description }) => {
          const score = scores[id]
          return (
            <a key={id} href={`#ex-${id}`}>
              <ScoreRing value={score ? score.ok / score.n : 0} label={score ? `${Math.round((100 * score.ok) / score.n)}` : '–'} />
              <h3>{title}</h3>
              <p>{description}</p>
              <b>
                {score
                  ? `${Math.round((100 * score.ok) / score.n)} % de réussite sur ${score.n} réponse${score.n > 1 ? 's' : ''}`
                  : 'Pas encore essayé'}
              </b>
            </a>
          )
        })}
      </div>
    </div>
  )
}
