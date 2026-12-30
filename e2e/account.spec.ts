import { randomUUID } from 'node:crypto'
import { readFile, rm } from 'node:fs/promises'
import { expect, test, type Browser, type Page } from '@playwright/test'

// En développement, le serveur écrit le code dans un fichier au lieu de l'envoyer.
const mail = (email: string) => new URL(`../api/MasterPiano.Api/mails/${email}.txt`, import.meta.url)
const newEmail = () => `${randomUUID()}@example.com`

async function askCode(page: Page, email: string) {
  await page.goto('/#compte')
  await page.getByLabel('Adresse e-mail').fill(email)
  await page.getByRole('button', { name: 'Recevoir un code' }).click()
  await expect(page.getByLabel('Code à 6 chiffres')).toBeFocused()
  const code = await readFile(mail(email), 'utf8')
  await rm(mail(email))
  return code
}
async function signIn(page: Page, email: string) {
  await page.getByLabel('Code à 6 chiffres').fill(await askCode(page, email))
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page.getByText('Progression synchronisée.')).toBeVisible()
}
const openPage = async (browser: Browser) => (await browser.newContext()).newPage()
const acquire = async (page: Page, lesson: string) => {
  await page.goto(`/#${lesson}`)
  await page.getByRole('button', { name: /acquise/i }).click()
}
/** Le serveur limite les codes à un par minute et par adresse : la deuxième session copie le cookie de la première. */
const sameAccount = async (browser: Browser, from: Page) => {
  const context = await browser.newContext()
  await context.addCookies(await from.context().cookies())
  return context.newPage()
}

test('la progression faite sans compte suit la personne sur un autre appareil', async ({ page, browser }) => {
  await acquire(page, 'touches')
  await signIn(page, newEmail())

  const phone = await sameAccount(browser, page)
  await phone.goto('/')
  await expect(phone.getByText('1 leçon acquise sur 32.')).toBeVisible()

  const saved = phone.waitForResponse((response) => response.url().endsWith('/api/progress'))
  await acquire(phone, 'mains')
  await saved
  await page.reload()
  await page.goto('/')
  await expect(page.getByText('2 leçons acquises sur 32.')).toBeVisible()
})

test('se déconnecter vide le navigateur sans toucher au compte', async ({ page, browser }) => {
  await acquire(page, 'touches')
  await signIn(page, newEmail())
  const other = await sameAccount(browser, page)

  await page.getByRole('button', { name: 'Se déconnecter', exact: true }).click()
  await expect(page.getByLabel('Adresse e-mail')).toBeVisible()
  await page.goto('/#parcours')
  await expect(page.getByText('32 leçons, de la première touche')).toBeVisible()

  await other.goto('/')
  await expect(other.getByText('1 leçon acquise sur 32.')).toBeVisible()

  // Une autre personne sur le même navigateur ne reçoit rien du premier compte.
  await signIn(page, newEmail())
  await page.goto('/#parcours')
  await expect(page.getByText('32 leçons, de la première touche')).toBeVisible()
})

test('un code faux est refusé, le bon marche encore après un rechargement', async ({ page }) => {
  const code = await askCode(page, newEmail())
  await page.getByLabel('Code à 6 chiffres').fill(code === '000000' ? '111111' : '000000')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page.getByRole('alert')).toHaveText('Code incorrect ou expiré.')

  await page.reload()
  await page.getByLabel('Code à 6 chiffres').fill(code)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page.getByRole('heading', { name: 'Ton compte' })).toBeVisible()
})

test('hors ligne, rien n’est perdu', async ({ page, context }) => {
  await signIn(page, newEmail())
  await context.setOffline(true)
  await page.evaluate(() => (location.hash = 'touches'))
  await page.getByRole('button', { name: /acquise/i }).click()
  await page.evaluate(() => (location.hash = 'compte'))
  await expect(page.getByText('Synchronisation en attente.')).toBeVisible()
  await page.getByRole('button', { name: 'Se déconnecter', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Connexion impossible')

  await context.setOffline(false)
  await expect(page.getByText('Progression synchronisée.')).toBeVisible()
})

test('une session fermée ailleurs garde la progression', async ({ page, browser }) => {
  await signIn(page, newEmail())
  const other = await sameAccount(browser, page)
  await other.goto('/#compte')
  await other.getByRole('button', { name: 'Se déconnecter de tous les appareils' }).click()
  await expect(other.getByLabel('Adresse e-mail')).toBeVisible()

  await acquire(page, 'touches')
  await page.goto('/#compte')
  await expect(page.getByRole('heading', { name: 'Reconnecte-toi' })).toBeVisible()
  await page.goto('/#parcours')
  await expect(page.getByText('1 leçon acquise sur 32.')).toBeVisible()
})

test('supprimer le compte garde la progression du navigateur', async ({ page, browser }) => {
  await acquire(page, 'touches')
  await signIn(page, newEmail())
  const other = await sameAccount(browser, page)

  await page.getByRole('button', { name: 'Supprimer mon compte' }).click()
  await page.getByRole('button', { name: 'Supprimer', exact: true }).click()
  await expect(page.getByText('Ton compte est supprimé.')).toBeVisible()
  await page.goto('/#parcours')
  await expect(page.getByText('1 leçon acquise sur 32.')).toBeVisible()

  await other.goto('/#compte')
  await expect(other.getByLabel('Adresse e-mail')).toBeVisible()
})

test('Vigil reste invisible pour tout le monde sauf le propriétaire', async ({ page, browser }) => {
  await page.goto('/#compte')
  await expect(page.getByLabel('Adresse e-mail')).toBeVisible()
  await expect(page.getByText(/vigil/i)).toHaveCount(0)
  await signIn(page, newEmail())
  await expect(page.getByText(/vigil/i)).toHaveCount(0)

  const owner = await openPage(browser)
  await owner.goto('/?vigil=show')
  await expect(owner).toHaveURL('/#compte')
  await owner.goto('/#compte')
  await expect(owner.getByRole('link', { name: 'Se connecter avec Vigil' })).toHaveAttribute('href', '/api/auth/vigil/login')
})

test('sans serveur, l’application reste celle d’avant', async ({ page }) => {
  await page.route('/api/**', (route) => route.fulfill({ status: 404 }))
  await page.goto('/#compte')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('La théorie musicale, les mains sur le clavier')
  await expect(page.getByRole('link', { name: 'Compte' })).toHaveCount(0)
})
