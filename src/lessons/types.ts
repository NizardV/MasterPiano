import type { ExerciseId } from '../exercises/definitions'
import type { StaffProps } from '../components/Staff'

export type Figure = StaffProps & { caption: string; tempo?: number }

export type QuizQuestion = { question: string; answer: string; others: string[]; explanation: string }

export type Lesson = {
  id: string
  title: string
  /** Exercice proposé à la fin de la leçon. */
  exercise?: ExerciseId
  /** Du HTML ou une portée à écouter. */
  blocks: (string | Figure)[]
  summary: string
  quiz: QuizQuestion[]
}

export type Unit = { title: string; description: string; lessons: Lesson[] }
