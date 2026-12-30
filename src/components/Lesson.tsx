import { useState } from 'react'
import { exerciseTitle } from '../exercises/definitions'
import { shuffle } from '../exercises/random'
import { lessons, units } from '../lessons'
import type { Figure as FigureData, Lesson as LessonData, QuizQuestion } from '../lessons/types'
import { parseScore } from '../music/notation'
import { toMidi } from '../music/theory'
import { buzz } from '../state/haptics'
import { center } from '../state/keyboard'
import { isDone, setDone, useProgress } from '../state/progress'
import { Icon } from './Icon'
import { ListenButton } from './ListenButton'
import { Staff } from './Staff'

function Figure({ caption, tempo, ...staff }: FigureData) {
  const showFirstNote = () => {
    const first = parseScore(staff.notes)[0].events.find((event) => event.notes.length)
    if (first) center(toMidi(first.notes[0]) + 4)
  }
  return (
    <figure>
      <div className="scroll"><Staff {...staff} /></div>
      <figcaption>
        <ListenButton source={staff.notes} tempo={tempo} onPlay={showFirstNote} />
        <span>{caption}</span>
      </figcaption>
    </figure>
  )
}

function Quiz({ question, answer, others, explanation, onSolved }: QuizQuestion & { onSolved: () => void }) {
  const [choices] = useState(() => shuffle([answer, ...others]))
  const [tried, setTried] = useState<string[]>([])
  const solved = tried.includes(answer)
  const choose = (choice: string) => {
    if (solved) return
    setTried([...tried, choice])
    buzz(choice === answer)
    if (choice === answer) onSolved()
  }
  const className = (choice: string) => {
    if (!tried.includes(choice)) return 'btn'
    return choice === answer ? 'btn ok' : 'btn ko'
  }
  return (
    <div className={solved ? 'q solved' : 'q'}>
      <p>{question}</p>
      <div className="opts">
        {choices.map((choice) => (
          <button type="button" key={choice} className={className(choice)} onClick={() => choose(choice)}>
            {choice}
          </button>
        ))}
      </div>
      <p className="msg" aria-live="polite">
        {solved ? `Exact. ${explanation}` : tried.length > 0 && 'Pas tout à fait. Essaie une autre réponse.'}
      </p>
    </div>
  )
}

export function Lesson({ lesson }: { lesson: LessonData }) {
  const acquired = isDone(useProgress(), lesson.id)
  const [solvedCount, setSolvedCount] = useState(0)
  const unit = units.find((other) => other.lessons.includes(lesson))
  const next = lessons[lessons.indexOf(lesson) + 1]

  const onSolved = () => {
    setSolvedCount(solvedCount + 1)
    if (solvedCount + 1 === lesson.quiz.length && !acquired) setDone(lesson.id, true)
  }

  return (
    <article className="wrap lesson">
      <a href="#parcours">Parcours</a> · {unit?.title}
      <h1>{lesson.title}</h1>
      {lesson.blocks.map((block, i) =>
        typeof block === 'string' ? (
          // Contenu écrit dans lessons/units.ts, jamais une saisie.
          <div key={i} dangerouslySetInnerHTML={{ __html: block }} />
        ) : (
          <Figure key={i} {...block} />
        ),
      )}
      <div className="keep">
        <h3>À retenir</h3>
        <p>{lesson.summary}</p>
      </div>
      <h2>Vérifie que c'est compris</h2>
      {lesson.quiz.map((question) => (
        <Quiz key={question.question} {...question} onSolved={onSolved} />
      ))}
      <div className="row actions">
        <button type="button" className={acquired ? 'btn acquired' : 'btn'} onClick={() => setDone(lesson.id, !acquired)}>
          {acquired ? 'Leçon acquise (annuler)' : 'Marquer comme acquise'}
        </button>
        {lesson.exercise && (
          <a className="btn" href={`#ex-${lesson.exercise}`}>
            S’exercer : {exerciseTitle(lesson.exercise).toLowerCase()}
          </a>
        )}
        {next ? (
          <a className="btn main" href={`#${next.id}`}>
            Suite : {next.title}
            <Icon name="arrow" />
          </a>
        ) : (
          <a className="btn main" href="#exercices">Aller aux exercices</a>
        )}
      </div>
    </article>
  )
}
