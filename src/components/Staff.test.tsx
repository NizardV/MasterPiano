import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { Staff, type StaffProps } from './Staff'

const draw = (props: StaffProps) => renderToStaticMarkup(<Staff {...props} />)
const count = (svg: string, text: string) => svg.split(text).length - 1
/** Hauteur de la première tête de note ; la ligne du bas est à 40, celle du haut à 0. */
const noteY = (props: StaffProps) => Number(/<ellipse[^>]*cy="([-\d.]+)"/.exec(draw(props))?.[1])

test('les notes sont à leur place dans les deux clés', () => {
  expect(noteY({ notes: 'E4' })).toBe(40)
  expect(noteY({ notes: 'F5' })).toBe(0)
  expect(noteY({ notes: 'C4' })).toBe(50)
  expect(noteY({ notes: 'G2', clef: 'fa' })).toBe(40)
  expect(noteY({ notes: 'C4', clef: 'fa' })).toBe(-10)
})

test('une altération vaut jusqu’à la barre de mesure', () => {
  expect(count(draw({ notes: 'F#4 F#4 | F#4' }), '♯')).toBe(2)
  expect(count(draw({ notes: 'F#4 F4' }), '♮')).toBe(1)
})

test('l’armure remplace les altérations devant les notes', () => {
  expect(count(draw({ notes: 'F#4 C#5', keySignature: 2 }), '♯')).toBe(2)
  expect(count(draw({ notes: 'F4', keySignature: 1 }), '♮')).toBe(1)
  expect(count(draw({ notes: 'r:1', keySignature: -6 }), '♭')).toBe(6)
})

test('deux voix font un système de piano', () => {
  const svg = draw({ notes: 'C4:1 // C3:1' })
  expect([count(svg, '𝄞'), count(svg, '𝄢')]).toEqual([1, 1])
})
