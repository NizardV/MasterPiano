import { useRef, useState, type FormEvent } from 'react'
import { messageOf, requestCode, VIGIL_LINK, VIGIL_LOGIN, type Account } from '../api'
import { deleteAccount, signIn, signOut, useAccount } from '../state/account'

/** Empêche les doubles envois et affiche l'erreur. */
function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async (action: () => Promise<void>) => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (cause) {
      setError(messageOf(cause))
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run }
}

type Pending = { request: string; email: string }
// Sur téléphone, lire l'e-mail peut faire recharger la page : la demande en cours est gardée.
const PENDING_KEY = 'masterpiano-code'
function readPending(): Pending | null {
  try {
    return JSON.parse(sessionStorage.getItem(PENDING_KEY) ?? 'null')
  } catch {
    return null
  }
}
function keepPending(pending: Pending | null) {
  try {
    if (pending) sessionStorage.setItem(PENDING_KEY, JSON.stringify(pending))
    else sessionStorage.removeItem(PENDING_KEY)
  } catch {
    // Stockage bloqué : seul le rechargement de la page fait perdre la demande.
  }
}

function SignIn() {
  const { linked, vigil } = useAccount()
  const [pending, setPending] = useState(readPending)
  const [email, setEmail] = useState(pending?.email ?? '')
  const [code, setCode] = useState('')
  const { busy, error, run } = useAction()

  const change = (next: Pending | null) => {
    keepPending(next)
    setPending(next)
    setCode('')
  }
  const send = () =>
    run(async () => {
      const { request } = await requestCode(email)
      change({ request, email: email.trim() })
    })
  const submit = (event: FormEvent, action: () => void) => {
    event.preventDefault()
    action()
  }

  if (pending) {
    const verify = () =>
      run(async () => {
        await signIn(pending.request, code)
        keepPending(null)
      })
    return (
      <>
        <h1>Entre ton code</h1>
        <p className="spaced">
          Il vient de partir vers <strong>{pending.email}</strong>. Il est valable 10 minutes. Regarde aussi dans les
          indésirables.
        </p>
        <form onSubmit={(event) => submit(event, verify)}>
          <label>
            Code à 6 chiffres
            <input
              key="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              title="6 chiffres"
              required
              // oxlint-disable-next-line jsx-a11y/no-autofocus -- ce champ remplace celui que la personne vient de valider
              autoFocus
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
            />
          </label>
          <p className="error" role="alert">{error}</p>
          <div className="row">
            <button className="btn main" disabled={busy}>Se connecter</button>
            <button type="button" className="btn" disabled={busy} onClick={send}>Renvoyer un code</button>
            <button type="button" className="btn" disabled={busy} onClick={() => change(null)}>Changer d'adresse</button>
          </div>
        </form>
      </>
    )
  }

  return (
    <>
      <h1>{linked ? 'Reconnecte-toi' : 'Retrouve ta progression partout'}</h1>
      <p className="spaced">
        {linked
          ? 'Ta session est terminée. Ta progression reste dans ce navigateur et rejoindra ton compte dès ta connexion.'
          : 'Sans compte, ta progression reste dans ce navigateur. Avec un compte, tu la retrouves sur ton ordinateur et ton téléphone. Ce que tu as déjà fait ici est gardé.'}
      </p>
      <form onSubmit={(event) => submit(event, send)}>
        <label>
          Adresse e-mail
          <input
            key="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <p className="error" role="alert">{error}</p>
        <div className="row">
          <button className="btn main" disabled={busy}>Recevoir un code</button>
          {vigil && <a className="btn" href={VIGIL_LOGIN}>Se connecter avec Vigil</a>}
        </div>
      </form>
      <p className="spaced">Pas de mot de passe : un code à 6 chiffres arrive par e-mail. Le compte se crée tout seul.</p>
    </>
  )
}

function SignedIn({ account }: { account: Account }) {
  const { synced } = useAccount()
  const { busy, error, run } = useAction()
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <>
      <h1>Ton compte</h1>
      <p className="spaced">
        Connecté avec <strong>{account.email}</strong>.
      </p>
      <p className="sync" role="status">
        {synced ? 'Progression synchronisée.' : 'Synchronisation en attente. Elle reprendra toute seule.'}
      </p>
      <div className="row">
        <button type="button" className="btn main" disabled={busy} onClick={() => run(() => signOut())}>
          Se déconnecter
        </button>
        <button type="button" className="btn" disabled={busy} onClick={() => run(() => signOut(true))}>
          Se déconnecter de tous les appareils
        </button>
      </div>
      <p className="spaced sync">
        À la déconnexion, ta progression quitte ce navigateur. Elle reste dans ton compte.
      </p>
      <p className="error" role="alert">{error}</p>
      {account.vigil && (
        <>
          <h2>Vigil</h2>
          {account.vigil === 'linked' ? (
            <p>Ton compte Vigil est relié.</p>
          ) : (
            <a className="btn" href={VIGIL_LINK}>Relier mon compte Vigil</a>
          )}
        </>
      )}
      <h2>Supprimer le compte</h2>
      <p>Ton adresse et ta progression sont effacées du serveur. Les sauvegardes les gardent jusqu'à 30 jours.</p>
      <button type="button" className="btn" onClick={() => dialog.current?.showModal()}>Supprimer mon compte</button>
      <dialog ref={dialog} aria-labelledby="delete-title">
        <h2 id="delete-title">Supprimer ton compte ?</h2>
        <p>C'est définitif. Ta progression restera seulement dans ce navigateur.</p>
        <form method="dialog" className="row">
          <button className="btn main" onClick={() => run(deleteAccount)}>Supprimer</button>
          <button className="btn">Annuler</button>
        </form>
      </dialog>
    </>
  )
}

export function AccountPage() {
  const { account, notice } = useAccount()
  return (
    <div className="wrap account">
      {notice && <p className="notice" role="status">{notice}</p>}
      {account ? <SignedIn account={account} /> : <SignIn />}
      <details>
        <summary>Tes données</summary>
        <p>
          Le compte garde ton adresse e-mail, tes leçons acquises, tes scores et les questions à revoir. Elles servent
          uniquement à te connecter et à synchroniser ta progression : ni publicité, ni mesure d'audience, ni revente.
        </p>
        <p>
          Elles sont stockées sur le serveur de MasterPiano, avec des sauvegardes gardées
          30 jours au plus, dont une copie chiffrée sur Google Drive.
          Resend, un service américain, transmet les e-mails de connexion. Un seul cookie est utilisé, pour rester
          connecté. Un compte inutilisé pendant trois ans est effacé.
        </p>
        <p>
          Le responsable est l'auteur de MasterPiano. Pour une question ou pour exercer tes droits (accès,
          rectification, effacement), écris-lui depuis <a href="https://nizard.dev">nizard.dev</a>. Tu peux aussi saisir
          la CNIL.
        </p>
      </details>
    </div>
  )
}
