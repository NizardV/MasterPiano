import { useEffect, useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { useConnection } from './audio/input'
import { stop } from './audio/player'
import { Icon, type IconName } from './components/Icon'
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
const SECTIONS: { id: Section; label: string; icon: IconName }[] = [
  { id: 'parcours', label: 'Parcours', icon: 'path' },
  { id: 'exercices', label: 'Exercices', icon: 'target' },
  { id: 'outils', label: 'Outils', icon: 'circle' },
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
  /** Fondu entre deux pages, là où le navigateur sait le faire. */
  const onChange = () => {
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return listener()
    // Une navigation plus rapide que le fondu l'interrompt : ce n'est pas une erreur.
    document.startViewTransition(() => flushSync(listener)).ready.catch(() => {})
  }
  addEventListener('hashchange', onChange)
  return () => removeEventListener('hashchange', onChange)
}

/** Une page à la fois : la quitter coupe le son et éteint le clavier. */
function Page({ children }: { children: ReactNode }) {
  useEffect(() => stop, [])
  return children
}

export function App() {
  const route = useSyncExternalStore(subscribeToHash, () => location.hash.slice(1))
  const { section, page } = resolve(route)
  const { label, connected } = useConnection()
  const main = useRef<HTMLElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    main.current?.scrollTo(0, 0)
  }, [route])

  return (
    <>
      <header>
        <a className="brand" href="#parcours">MasterPiano</a>
        <button type="button" className={connected ? 'connected' : undefined} onClick={() => dialog.current?.showModal()}>
          <Icon name="plug" />
          {label}
        </button>
      </header>
      <nav aria-label="Sections">
        {SECTIONS.map(({ id, label: name, icon }) => (
          <a key={id} href={`#${id}`} aria-current={id === section ? 'page' : undefined}>
            <Icon name={icon} />
            {name}
          </a>
        ))}
      </nav>
      <main ref={main} tabIndex={-1}>
        <Page key={route}>{page}</Page>
      </main>
      <Keyboard hidden={route === 'ex-rythme'} />
      <PianoDialog ref={dialog} />
    </>
  )
}
