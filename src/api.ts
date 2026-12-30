import type { Merged, Progress } from './state/progress'

/** `vigil` n'existe que pour le propriétaire du site. */
export type Account = { id: string; email: string; vigil: 'available' | 'linked' | null }
export type Session = { available: boolean; account: Account | null }

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function request<T>(method: string, path: string, body?: unknown, keepalive = false): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      keepalive,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'Connexion impossible. Vérifie ta connexion internet.')
  }
  if (!response.ok) {
    const { title }: { title?: string } = await response.json().catch(() => ({}))
    const known = [400, 409, 429, 503].includes(response.status) && title
    throw new ApiError(
      response.status,
      known ||
        (response.status === 429
          ? 'Trop de tentatives. Réessaie un peu plus tard.'
          : 'Le serveur ne répond pas correctement. Réessaie dans un instant.'),
    )
  }
  return (response.status === 204 ? undefined : await response.json()) as T
}

export const getSession = () => request<Session>('GET', '/account')
export const requestCode = (email: string) => request<{ request: string }>('POST', '/auth/code', { email })
export const verifyCode = (id: string, code: string) =>
  request<Account>('POST', '/auth/verify', { request: id, code })
export const signOut = (everywhere: boolean) =>
  request<void>('POST', everywhere ? '/account/sign-out-everywhere' : '/account/sign-out')
export const deleteAccount = () => request<void>('DELETE', '/account')

export const saveProgress = (user: string, device: string, { done, ex, weak, weakAt }: Progress, keepalive: boolean) =>
  request<Merged>(
    'PUT',
    '/progress',
    {
      user,
      device,
      done,
      ex,
      weak: Object.fromEntries(Object.entries(weak).map(([id, items]) => [id, { items, t: weakAt[id] ?? 0 }])),
    },
    keepalive,
  )

/** Ces adresses s'ouvrent comme des pages : elles passent par Vigil puis reviennent. */
export const VIGIL_LOGIN = '/api/auth/vigil/login'
export const VIGIL_LINK = '/api/auth/vigil/link'

export const messageOf = (cause: unknown) => (cause instanceof ApiError ? cause.message : 'Une erreur est survenue.')
