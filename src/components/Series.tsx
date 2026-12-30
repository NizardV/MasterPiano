import { useEffect, useRef, useState } from 'react'
import { onNote } from '../audio/input'
import { later, play, stop } from '../audio/player'
import { EXERCISES, type Question, type QuestionExerciseId } from '../exercises/definitions'
import { pickWeighted } from '../exercises/random'
import { parseScore } from '../music/notation'
import { frenchName, pitchClass, spellKey, toMidi } from '../music/theory'
import { buzz } from '../state/haptics'
import { flash, light, mark } from '../state/keyboard'
import { recordAnswer, weakItems } from '../state/progress'
import { ListenButton } from './ListenButton'
import { ScoreRing } from './ScoreRing'
import { Staff } from './Staff'

type Asked = { item: string; question: Question }

/** Tire une question, différente de la précédente ; les questions ratées ont plus de chances de sortir. */
function draw(id: QuestionExerciseId, level: number, previous?: string): Asked {
  const { pool, make } = EXERCISES[id]
  const weak = weakItems(id)
  const candidates = pool(level).filter((item) => JSON.stringify(item) !== previous)
  const chosen = pickWeighted(candidates, (item) => 1 + (weak[JSON.stringify(item)] ?? 0))
  return { item: JSON.stringify(chosen), question: make(chosen) }
}

type SeriesProps = { id: QuestionExerciseId; level: number; onRestart: () => void }

export function Series({ id, level, onRestart }: SeriesProps) {
  const length = EXERCISES[id].length ?? 10
  const [index, setIndex] = useState(0)
  const [results, setResults] = useState<boolean[]>([])
  const [asked, setAsked] = useState(() => draw(id, level))

  const correct = results.filter(Boolean).length
  const streak = results.length - 1 - results.lastIndexOf(false)

  if (index >= length) {
    return (
      <div className="end">
        <ScoreRing value={correct / length} label={`${correct} sur ${length}`} />
        <p>
          {correct === length
            ? 'Sans faute : passe au niveau suivant.'
            : correct >= length * 0.8
              ? 'Solide. Encore une série pour ancrer.'
              : 'Les questions ratées reviendront plus souvent dans la prochaine série.'}
        </p>
        <div className="row">
          <button type="button" className="btn main" onClick={onRestart}>Nouvelle série</button>
          <a className="btn" href="#exercices">Autres exercices</a>
        </div>
      </div>
    )
  }

  return (
    <>
      <div
        className="bar"
        role="progressbar"
        aria-label="Avancement"
        aria-valuemin={0}
        aria-valuemax={length}
        aria-valuenow={index}
      >
        {Array.from({ length }, (_, i) => (
          <i key={i} className={i < results.length ? (results[i] ? 'right' : 'wrong') : i === index ? 'now' : undefined} />
        ))}
        {streak > 2 && <b key={streak}>{streak} d’affilée</b>}
      </div>
      <QuestionCard
        key={index}
        question={asked.question}
        autoPlay={index > 0}
        onAnswer={(right) => {
          setResults([...results, right])
          buzz(right)
          recordAnswer(id, right, asked.item)
        }}
        onNext={() => {
          setIndex(index + 1)
          setAsked(draw(id, level, asked.item))
        }}
      />
    </>
  )
}

type CardProps = {
  question: Question
  /** Le navigateur refuse le son avant un premier geste : pas à la première question. */
  autoPlay: boolean
  onAnswer: (right: boolean) => void
  onNext: () => void
}

function QuestionCard({ question, autoPlay, onAnswer, onNext }: CardProps) {
  const { ask, staff, listen, choices, answer, target, explanation, solution } = question
  const [result, setResult] = useState<'right' | 'wrong' | null>(null)
  const [chosen, setChosen] = useState<string | null>(null)
  const [hint, setHint] = useState(
    target?.kind === 'sequence' ? `Commence par ${target.names[0].toLowerCase()}.` : '',
  )
  // Un accord en MIDI envoie plusieurs notes avant le rendu suivant : l'avancement vit hors de l'état React.
  const attempt = useRef({ over: false, mistaken: false, found: [] as number[] })
  const nextButton = useRef<HTMLButtonElement>(null)
  const goNext = useRef(onNext)
  useEffect(() => {
    goNext.current = onNext
  })

  useEffect(() => {
    if (listen && autoPlay) play(listen, 84, false)
    return stop
  }, [listen, autoPlay])

  useEffect(() => {
    if (result === 'wrong') nextButton.current?.focus({ preventScroll: true })
  }, [result])

  const finish = (right: boolean) => {
    if (attempt.current.over) return
    attempt.current.over = true
    setResult(right ? 'right' : 'wrong')
    onAnswer(right)
    if (right) {
      later(() => goNext.current(), staff || listen ? 1300 : 1000)
    } else if (solution) {
      play(solution)
      if (!listen) {
        const midis = parseScore(solution)[0].events.flatMap((event) => event.notes.map(toMidi))
        later(() => light(midis, [], true), 2600)
      }
    }
  }

  /** Une erreur est permise dans un accord ou une gamme ; la question compte alors comme ratée. */
  const miss = (midi: number, message: string) => {
    flash(midi, 'bad')
    if (attempt.current.mistaken) return finish(false)
    attempt.current.mistaken = true
    setHint(message)
  }

  const answerWith = (midi: number) => {
    const { over, found, mistaken } = attempt.current
    if (over || !target) return
    const tone = pitchClass(midi)
    const name = frenchName(spellKey(midi))

    if (target.kind === 'key') {
      if (midi !== target.midi && tone === pitchClass(target.midi)) {
        setHint('Bonne note, mais à une autre octave. Compare avec le do central.')
        return
      }
      flash(midi, midi === target.midi ? 'good' : 'bad')
      finish(midi === target.midi)
    } else if (target.kind === 'set') {
      const single = target.classes.length === 1
      if (!target.classes.includes(tone)) {
        if (!single) return miss(midi, `${name} n’est pas dans l’accord. Il te reste un essai.`)
        flash(midi, 'bad')
        return finish(false)
      }
      if (!found.includes(tone)) found.push(tone)
      if (single) flash(midi, 'good')
      else mark(midi, 'good', true)
      if (found.length === target.classes.length) finish(!mistaken)
      else setHint(`${found.length} note${found.length > 1 ? 's' : ''} sur ${target.classes.length}.`)
    } else {
      if (tone !== target.classes[found.length]) {
        return miss(midi, `${name} n’est pas la suivante. Vérifie l’écart, il te reste un essai.`)
      }
      found.push(tone)
      flash(midi, 'good')
      setHint(target.names.slice(0, found.length).join(' '))
      if (found.length === target.classes.length) finish(!mistaken)
    }
  }
  useEffect(() => onNote(answerWith))

  const choiceClass = (choice: string) => {
    if (result && choice === answer) return 'btn ok'
    return choice === chosen ? 'btn ko' : 'btn'
  }

  return (
    <>
      <p className="ask">{ask}</p>
      {staff && (
        <figure>
          <div className="scroll"><Staff {...staff} verdict={result ?? undefined} /></div>
        </figure>
      )}
      {listen && (
        <p>
          <ListenButton source={listen} showKeys={result !== null} main />
        </p>
      )}
      {choices && (
        <div className={choices.length > 6 ? 'opts many' : 'opts'}>
          {choices.map((choice) => (
            <button
              type="button"
              key={choice}
              className={choiceClass(choice)}
              onClick={() => {
                if (result) return
                setChosen(choice)
                finish(choice === answer)
              }}
            >
              {choice}
            </button>
          ))}
        </div>
      )}
      <p className={`msg ${result ?? ''}`} aria-live="polite">
        {result ? `${result === 'right' ? 'Exact. ' : 'Réponse : '}${explanation}` : hint}
      </p>
      <div className="row next">
        {result ? (
          <button type="button" ref={nextButton} className="btn main" onClick={onNext}>Suivant</button>
        ) : (
          !choices && <button type="button" className="btn" onClick={() => finish(false)}>Voir la réponse</button>
        )}
      </div>
    </>
  )
}
