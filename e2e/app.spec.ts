import { expect, test as base, type Page } from '@playwright/test'
import { EXERCISE_LIST } from '../src/exercises/definitions'
import { lessons } from '../src/lessons'

/** Toute erreur de la page, y compris un blocage par la politique de sécurité, fait échouer le test. */
const test = base.extend<{ page: Page }>({
  page: async ({ page }, provide) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    await provide(page)
    expect(errors).toEqual([])
  },
})

const key = (page: Page, midi: number) => page.locator(`[data-midi="${midi}"]`)
/** Toutes les touches d'un coup, comme un accord envoyé en MIDI. */
const press = async (page: Page, ...midis: number[]) => {
  await expect(key(page, 60)).toBeAttached()
  await page.evaluate((keys) => {
    for (const midi of keys) {
      document
        .querySelector(`[data-midi="${midi}"]`)!
        .dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    }
  }, midis)
}
const message = (page: Page) => page.locator('main .msg')
const saved = (page: Page, name: string) =>
  page.evaluate((item) => JSON.parse(localStorage.getItem(item) ?? 'null'), name)

const routes = [
  'parcours',
  'exercices',
  'outils',
  ...lessons.map(({ id }) => id),
  ...EXERCISE_LIST.map(({ id }) => `ex-${id}`),
]

test('chaque page s’affiche sans déborder', async ({ page }) => {
  await page.goto('/')
  for (const route of routes) {
    await page.evaluate((hash) => (location.hash = hash), route)
    await expect(page.locator('nav [aria-current=page]'), route).toHaveCount(1)
    await expect(page.locator('main').locator('h1, h2').first(), route).toBeVisible()
    const overflow = await page.evaluate(() => {
      const main = document.querySelector('main')!
      return Math.max(main.scrollWidth - main.clientWidth, document.documentElement.scrollWidth - innerWidth)
    })
    expect(overflow, route).toBeLessThanOrEqual(0)
  }
})

test('les polices viennent du site', async ({ page }) => {
  await page.goto('/')
  await expect
    .poll(() => page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, ''))))
    .toEqual(expect.arrayContaining(['Bodoni Moda', 'Figtree', 'Noto Music']))
})

test('réussir le quiz valide la leçon, et le navigateur s’en souvient', async ({ page }) => {
  const lesson = lessons[0]
  await page.goto(`/#${lesson.id}`)
  for (const { question, answer, others } of lesson.quiz) {
    const block = page.locator('.q').filter({ has: page.getByText(question, { exact: true }) })
    await block.getByRole('button', { name: others[0], exact: true }).click()
    await expect(block.locator('.msg')).toContainText('Pas tout à fait')
    await block.getByRole('button', { name: answer, exact: true }).click()
    await expect(block.locator('.msg')).toContainText('Exact.')
  }
  await expect(page.getByRole('button', { name: 'Leçon acquise (annuler)' })).toBeVisible()
  await page.goto('/')
  await expect(page.getByText(`1 leçon acquise sur ${lessons.length}.`)).toBeVisible()
})

test('la progression de la première version est conservée', async ({ page }) => {
  await page.addInitScript((id) => {
    localStorage.setItem(
      'solfege-piano-1',
      JSON.stringify({
        done: { [id]: { v: true, t: 1 } },
        ex: { lecture: { ok: 3, n: 4 } },
        weak: { lecture: { '["sol","E4"]': 2 } },
      }),
    )
    localStorage.setItem('solfege-lvl', JSON.stringify({ lecture: 1, bpm: 84 }))
    localStorage.setItem('solfege-tools', JSON.stringify({ r: 'Eb', k: 'c:m7', bpm: 100, sig: 3 }))
  }, lessons[0].id)
  await page.goto('/')
  await expect(page.getByRole('link', { name: `Continuer : ${lessons[1].title}` })).toBeVisible()
  await page.goto('/#exercices')
  await expect(page.getByText('75 % de réussite sur 4 réponses')).toBeVisible()
  await page.goto('/#ex-lecture')
  await expect(page.getByRole('radio', { name: 'Clé de fa' })).toBeChecked()
  await page.goto('/#ex-rythme')
  await expect(page.getByLabel('Tempo')).toHaveValue('84')
  await page.goto('/#outils')
  await expect(page.getByLabel('Tonique')).toHaveValue('Eb')
  await expect(page.getByLabel('Type')).toHaveValue('c:m7')
  await expect(page.locator('.beats i')).toHaveCount(3)
})

test('un accord joué s’écrit sur la portée avec son nom', async ({ page }) => {
  await page.goto('/')
  await press(page, 62, 65, 69)
  await expect(page.locator('.paper')).toContainText('Ré · Fa · La = Ré mineur')
})

test('le clavier de l’ordinateur joue, et se replie', async ({ page }) => {
  await page.goto('/')
  await expect(async () => {
    await page.keyboard.press('KeyA')
    await expect(page.locator('#status')).toHaveText('Do central', { timeout: 500 })
  }).toPass()
  await page.getByRole('button', { name: 'Replier' }).click()
  await expect(page.locator('#keys')).toBeHidden()
  await page.getByRole('button', { name: 'Afficher le clavier' }).click()
  await expect(key(page, 60)).toBeInViewport()
})

test('trouver les touches : bonne puis mauvaise réponse', async ({ page }) => {
  const midis: Record<string, number> = { do: 60, ré: 62, mi: 64, fa: 65, sol: 67, la: 69, si: 71 }
  const asked = async () => midis[(await page.locator('.ask').innerText()).replace('Joue ', '')]
  await page.goto('/#ex-touches')
  await press(page, await asked())
  await expect(message(page)).toContainText('Exact.')
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1')
  const right = await asked()
  await press(page, right === 60 ? 62 : 60)
  await expect(message(page)).toContainText('Réponse :')
  await expect(page.getByRole('button', { name: 'Suivant' })).toBeFocused()
  expect((await saved(page, 'solfege-piano-1')).ex.touches).toEqual({ ok: 1, n: 2 })
})

test('un accord envoyé d’un bloc, comme en MIDI, est compris', async ({ page }) => {
  await page.goto('/#ex-accord')
  await page.getByRole('button', { name: 'Voir la réponse' }).click()
  const { weak } = await saved(page, 'solfege-piano-1')
  expect(Object.keys(weak.accord)).toHaveLength(1)
  await page.getByRole('button', { name: 'Suivant' }).click()

  const [, root, quality] = /^Joue (\S+) (majeur|mineur)/.exec(await page.locator('.ask').innerText())!
  const roots = ['do', 'ré♭', 'ré', 'mi♭', 'mi', 'fa', 'fa♯', 'sol', 'la♭', 'la', 'si♭', 'si']
  const base = 48 + roots.indexOf(root)
  await press(page, base, base + (quality === 'majeur' ? 4 : 3), base + 7)
  await expect(message(page)).toContainText('Exact.')
})

test('le rythme cache le clavier et compte les frappes', async ({ page }) => {
  await page.goto('/#ex-rythme')
  await expect(page.locator('#dock')).toBeHidden()
  await page.getByLabel('Tempo').selectOption('100')
  await page.getByRole('button', { name: 'Démarrer' }).click()
  await expect(message(page)).toHaveText('À toi !')
  await page.locator('#tap').dispatchEvent('pointerdown')
  await page.keyboard.press('Space')
  await expect(message(page)).toContainText(/frappes? justes? sur/, { timeout: 12_000 })
})

test('les outils allument la gamme choisie', async ({ page }) => {
  await page.goto('/#outils')
  await page.getByLabel('Tonique').selectOption('D')
  await expect(page.locator('figcaption')).toContainText('Ré, gamme majeure : Ré Mi Fa♯ Sol La Si Do♯ Ré')
  await expect(page.locator('#kb .lit')).toHaveCount(8)
  await page.getByRole('button', { name: 'Mi♭ majeur' }).click()
  await expect(page.getByLabel('Tonique')).toHaveValue('Eb')
  await page.getByRole('button', { name: 'Démarrer' }).click()
  await expect(page.locator('.beats .on')).toHaveCount(1)
  await page.goto('/#exercices')
  await expect(page.locator('#kb .lit')).toHaveCount(0)
})

test('la portée suit l’exemple écouté, et un second appui l’arrête', async ({ page }) => {
  await page.goto(`/#${lessons[0].id}`)
  const figure = page.locator('figure').first()
  await figure.getByRole('button', { name: 'Écouter' }).click()
  await expect(figure.locator('.note.on')).toHaveCount(1)
  await figure.getByRole('button', { name: 'Arrêter' }).click()
  await expect(figure.locator('.note.on')).toHaveCount(0)
  await expect(figure.getByRole('button', { name: 'Écouter' })).toBeVisible()
})

test('glisser la souris sur le clavier joue plusieurs notes', async ({ page, isMobile }) => {
  test.skip(isMobile, 'au doigt, glisser fait défiler le clavier')
  await page.goto('/')
  const box = (await key(page, 60).boundingBox())!
  const y = box.y + box.height - 10
  await page.mouse.move(box.x + 5, y)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 2.5, y, { steps: 8 })
  await page.mouse.up()
  await expect(page.locator('.paper')).toContainText('Do · Ré · Mi')
})
