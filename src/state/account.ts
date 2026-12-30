import * as api from '../api'
import type { Account } from '../api'
import {
  addScores,
  clearProgress,
  getProgress,
  merge,
  onProgressChange,
  PROGRESS_KEY,
  reloadProgress,
  replaceProgress,
} from './progress'
import { load, save } from './storage'
import { createStore } from './store'

/** Compte auquel appartient la progression de ce navigateur, même hors ligne ou session expirée. */
type Link = { user?: string; device?: string; vigil?: boolean }
const LINK_KEY = 'masterpiano-compte'
const readLink = (): Link => load(LINK_KEY)
let link = readLink()

type State = {
  /** Le serveur propose la connexion. */
  available: boolean
  account: Account | null
  linked: boolean
  synced: boolean
  /** Le bouton Vigil n'apparaît que sur les navigateurs du propriétaire. */
  vigil: boolean
  notice?: string
}
const store = createStore<State>({
  available: false,
  account: null,
  linked: Boolean(link.user),
  synced: false,
  vigil: Boolean(link.vigil),
})
const patch = (change: Partial<State>) => store.set({ ...store.get(), ...change })

export const useAccount = store.use
export const isAccountVisible = ({ available, linked }: State) => available || linked

function setLink(next: Link) {
  link = next
  save(LINK_KEY, next)
  patch({ linked: Boolean(next.user), vigil: Boolean(next.vigil) })
}

let timer: ReturnType<typeof setTimeout> | undefined
let running: Promise<void> | undefined
let syncedAt = 0

async function exchange(keepalive: boolean) {
  clearTimeout(timer)
  const { user, device } = link
  if (!user || !device || store.get().account?.id !== user) return
  const sent = getProgress()
  try {
    const merged = await api.saveProgress(user, device, sent, keepalive)
    // Déconnexion pendant l'échange : cette réponse ne concerne plus ce navigateur.
    if (link.user !== user || link.device !== device) return
    const unchanged = getProgress() === sent
    replaceProgress(merge(getProgress(), merged))
    syncedAt = Date.now()
    patch({ synced: unchanged })
    if (!unchanged) schedule()
  } catch (cause) {
    patch({ synced: false })
    if (cause instanceof api.ApiError && (cause.status === 401 || cause.status === 409)) await refresh()
    throw cause
  }
}

/** Envoie ce qui a changé ici et reçoit ce qui a changé ailleurs. Un seul échange à la fois. */
async function sync(keepalive = false): Promise<void> {
  while (running) await running.catch(() => {})
  running = exchange(keepalive).finally(() => (running = undefined))
  return running
}
const trySync = (keepalive?: boolean) => void sync(keepalive).catch(() => {})

function schedule() {
  if (!store.get().account) return
  patch({ synced: false })
  clearTimeout(timer)
  timer = setTimeout(trySync, 2000)
}

/** Relie ce navigateur au compte : une progression faite sans compte s'y ajoute, celle d'un autre compte jamais. */
function attach(account: Account) {
  if (link.user !== account.id) {
    if (link.user) clearProgress()
    setLink({ ...link, user: account.id, device: crypto.randomUUID() })
  }
  if (account.vigil === 'linked' && !link.vigil) setLink({ ...link, vigil: true })
  patch({ account })
}

async function refresh() {
  try {
    const { available, account } = await api.getSession()
    patch({ available, account: null })
    if (account) attach(account)
  } catch {
    // Serveur absent ou hors ligne : l'application continue avec la progression du navigateur.
  }
}

const VIGIL_RESULTS: Record<string, string | undefined> = {
  show: undefined,
  'signed-in': undefined,
  linked: 'Ton compte Vigil est relié. Tu peux maintenant te connecter avec lui.',
  'not-linked': 'Ce compte Vigil n’est relié à aucun compte MasterPiano.',
  unavailable: 'Vigil ne répond pas. Connecte-toi avec un code.',
  failed: 'La connexion avec Vigil n’a pas abouti.',
}

/** Lit le résultat laissé dans l'adresse par le serveur, puis l'en retire. */
function takeVigilResult() {
  const url = new URL(location.href)
  const result = url.searchParams.get('vigil')
  if (result === null) return
  url.searchParams.delete('vigil')
  if (result !== 'signed-in') url.hash = 'compte'
  history.replaceState(null, '', url)
  if (!Object.hasOwn(VIGIL_RESULTS, result)) return
  if (result === 'show') setLink({ ...link, vigil: true })
  patch({ notice: VIGIL_RESULTS[result] })
}

export function startAccount() {
  takeVigilResult()
  onProgressChange(schedule)
  void refresh().then(() => trySync())

  addEventListener('online', () => void refresh().then(() => trySync()))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (!store.get().synced) trySync(true)
    } else if (Date.now() - syncedAt > 60_000) {
      trySync()
    }
  })
  addEventListener('storage', ({ key }) => {
    if (key === PROGRESS_KEY || key === null) reloadProgress()
    if (key === LINK_KEY || key === null) {
      const { user } = link
      link = readLink()
      patch({ linked: Boolean(link.user), vigil: Boolean(link.vigil) })
      // Connexion ou déconnexion dans un autre onglet.
      if (link.user !== user) {
        patch({ account: null })
        void refresh()
      }
    }
  })
}

export async function signIn(request: string, code: string) {
  attach(await api.verifyCode(request, code))
  patch({ notice: undefined })
  trySync()
}

/** La progression reste dans le compte et quitte ce navigateur, qui peut servir à quelqu'un d'autre. */
export async function signOut(everywhere = false) {
  await sync()
  await api.signOut(everywhere)
  setLink({ vigil: link.vigil })
  clearProgress()
  patch({ account: null, notice: undefined })
}

/** Le compte disparaît du serveur ; la progression reste dans ce navigateur. */
export async function deleteAccount() {
  await sync()
  await api.deleteAccount()
  setLink({})
  const progress = getProgress()
  replaceProgress({ ...progress, ex: addScores(progress.ex, progress.others), others: {} })
  patch({ account: null, notice: 'Ton compte est supprimé. Ta progression reste dans ce navigateur.' })
}
