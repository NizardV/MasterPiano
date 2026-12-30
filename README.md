# MasterPiano

Application web en français pour apprendre la théorie musicale au piano.

- 32 leçons, du repérage des touches aux modulations, avec portées dessinées et exemples sonores
- 10 types d'exercices à niveaux : lecture, touches, intervalles, armures, accords, gammes, oreille, cadences, rythme
- Explorateur de gammes et d'accords, cycle des quintes, métronome
- Compte facultatif, sans mot de passe, pour retrouver sa progression sur tous ses appareils
- Jeu à la souris, au clavier d'ordinateur, au micro (une note à la fois) ou en MIDI (Chrome, Edge)

## Lancer

Il faut Node.js 24 ou plus récent.

```sh
npm install
npm run dev
```

L'application fonctionne sans serveur : la progression reste alors dans le navigateur et le compte n'est pas proposé.
Pour travailler sur les comptes, il faut aussi Docker et le SDK .NET 10 :

```sh
docker compose up -d --wait
dotnet run --project api/MasterPiano.Api
```

En développement, aucun e-mail ne part : le code est écrit dans `api/MasterPiano.Api/mails/<adresse>.txt`.

## Vérifier

```sh
npm run lint
npm test                           # théorie, leçons, exercices, portées, micro
docker compose up -d --wait        # base de données des tests suivants
dotnet test api/MasterPiano.Api.Tests
npx playwright install chromium    # une seule fois
npm run build
npm run test:e2e                   # l'application compilée, sur ordinateur et téléphone
```

## Mettre en ligne

Chaque pull request est testée. Chaque push sur `main` l'est aussi, puis le site compilé est envoyé
sur https://piano.nizard.dev si tout passe (`.github/workflows/ci.yml`).

La clé SSH de GitHub ne peut lancer qu'une commande sur le serveur, `deploy/receive.sh`, qui remplace la version en ligne.
Pour revenir en arrière, relancer sur GitHub le déploiement d'un ancien commit, ou annuler le commit fautif.

Installation du serveur, à faire une fois :

1. copier `deploy/receive.sh` dans `/usr/local/bin/masterpiano-deploy` (propriétaire root, exécutable) ;
2. ajouter la clé publique à `~/.ssh/authorized_keys`, précédée de `restrict,command="/usr/local/bin/masterpiano-deploy"` ;
3. renseigner les secrets `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY` et `VPS_KNOWN_HOSTS` du dépôt ;
4. installer `deploy/nginx.conf`, puis lancer certbot : le micro et le MIDI exigent le HTTPS.

Pour les comptes, en plus :

1. créer `~/masterpiano/backups` et y placer à côté `compose.prod.yaml` (renommé `compose.yaml`), `backup.sh` et
   `offsite-backup.sh` ;
2. copier `.env.example` dans `~/masterpiano/.env`, lisible par son seul propriétaire, et le remplir ;
3. copier `masterpiano-offsite.service` et `.timer` dans `/etc/systemd/system/`, puis activer le timer ;
4. donner la valeur `true` à la variable `API_ENABLED` du dépôt : le prochain push sur `main` installe le serveur.

Après un changement dans `.env` :

```sh
cd ~/masterpiano && docker compose --env-file .env --env-file image.env up -d
```

Les fichiers de `deploy/` ne sont pas envoyés automatiquement : les recopier après une modification.

### Sauvegardes

La base est sauvegardée chaque jour dans `~/masterpiano/backups` (14 jours), puis copiée chiffrée sur Google Drive
(30 jours). Pour restaurer, ce qui **remplace** les données actuelles :

```sh
cd ~/masterpiano
docker compose --env-file .env --env-file image.env stop api
docker compose --env-file .env --env-file image.env exec -T db \
  pg_restore -U masterpiano -d masterpiano --clean --if-exists < backups/FICHIER.dump
docker compose --env-file .env --env-file image.env start api
```

## Comptes et sécurité

- Un code à 6 chiffres arrive par e-mail : 10 minutes, un seul usage, 5 essais, enregistré chiffré. Les envois et les
  essais sont limités par adresse e-mail et par connexion.
- La session est un cookie `HttpOnly`, `Secure`, `SameSite=Lax`, inaccessible aux scripts et aux autres sous-domaines.
- Une leçon garde son changement le plus récent. Les scores s'additionnent entre appareils.
- Vigil (OpenID Connect) est réservé au propriétaire du site. L'adresse `/?vigil=show` affiche son bouton sur un nouvel
  appareil ; le secret est la connexion à Vigil, pas cette adresse.

## Technique

React, TypeScript et Vite, sans autre dépendance dans l'application. Le serveur de comptes utilise ASP.NET Core et PostgreSQL.

- `src/music` : notes, gammes, accords et lecture de la notation des exemples
- `src/lessons`, `src/exercises` : contenu des leçons et fabrication des questions
- `src/audio` : son synthétisé avec Web Audio, micro (hauteur estimée par la méthode YIN) et MIDI
- `src/components` : pages, portées en SVG et clavier
- `src/state` : clavier allumé, progression conservée dans le navigateur et synchronisation du compte
- `api` : codes par e-mail, sessions, Vigil et progression

Les polices (Bodoni Moda, Figtree, Noto Music) sont incluses dans `src/fonts`.

## Licence

[MIT](LICENSE) pour le code. Les polices gardent leur licence OFL, jointe dans `public/licenses`.
