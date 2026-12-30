import { useEffect, useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from 'react'
import { useConnection } from './audio/input'
import { stop } from './audio/player'
import { ExerciseList } from './components/ExerciseList'
import { ExercisePage } from './components/ExercisePage'
import { Home } from './components/Home'
import { Keyboard } from './components/Keyboard'
import { Lesson } from './components/Lesson'
import { PianoDialog } from './components/PianoDialog'
import { Tools } from './components/Tools'
import { isExerciseId } from './exercises/definitions'
import { lessons } from './lessons'

type Section = 'parcours' | 'exercices' | 'outils'
const SECTIONS: { id: Section; label: string }[] = [
  { id: 'parcours', label: 'Parcours' },
  { id: 'exercices', label: 'Exercices' },
  { id: 'outils', label: 'Outils' },
]

function resolve(route: string): { section: Section; page: ReactNode } {
  if (route === 'outils') return { section: 'outils', page: <Tools /> }
  if (route === 'exercices') return { section: 'exercices', page: <ExerciseList /> }
  const exercise = route.startsWith('ex-') ? route.slice(3) : ''
  if (isExerciseId(exercise)) return { section: 'exercices', page: <ExercisePage id={exercise} /> }
  const lesson = lessons.find(({ id }) => id === route)
  return { section: 'parcours', page: lesson ? <Lesson lesson={lesson} /> : <Home /> }
}

function subscribeToHash(listener: () => void) {
  addEventListener('hashchange', listener)
  return () => removeEventListener('hashchange', listener)
}

/** Une page à la fois : la quitter coupe le son et éteint le clavier. */
function Page({ children }: { children: ReactNode }) {
  useEffect(() => stop, [])
  return children
}

export function App() {
  const route = useSyncExternalStore(subscribeToHash, () => location.hash.slice(1))
  const { section, page } = resolve(route)
  const { label } = useConnection()
  const main = useRef<HTMLElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    main.current?.scrollTo(0, 0)
  }, [route])

  return (
    <>
      <header>
        <b>MasterPiano</b>
        <nav aria-label="Sections">
          {SECTIONS.map(({ id, label: name }) => (
            <a key={id} href={`#${id}`} aria-current={id === section ? 'page' : undefined}>{name}</a>
          ))}
        </nav>
        <button type="button" onClick={() => dialog.current?.showModal()}>{label}</button>
      </header>
      <main ref={main} tabIndex={-1}>
        <Page key={route}>{page}</Page>
      </main>
      <Keyboard hidden={route === 'ex-rythme'} />
      <PianoDialog ref={dialog} />
    </>
  )
}
