# MasterPiano

Application web en français pour apprendre la théorie musicale au piano.

- 32 leçons, du repérage des touches aux modulations, avec portées dessinées et exemples sonores
- 10 types d'exercices à niveaux : lecture, touches, intervalles, armures, accords, gammes, oreille, cadences, rythme
- Explorateur de gammes et d'accords, cycle des quintes, métronome
- Jeu à la souris, au clavier d'ordinateur, au micro (une note à la fois) ou en MIDI (Chrome, Edge)

## Lancer

Il faut Node.js 24 ou plus récent.

```sh
npm install
npm run dev
```

## Vérifier

```sh
npm run lint
npm test                           # théorie, leçons, exercices, portées, micro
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

Ces deux fichiers de `deploy/` ne sont pas envoyés automatiquement : les recopier après une modification.

## Technique

React, TypeScript et Vite, sans autre dépendance dans l'application.

- `src/music` : notes, gammes, accords et lecture de la notation des exemples
- `src/lessons`, `src/exercises` : contenu des leçons et fabrication des questions
- `src/audio` : son synthétisé avec Web Audio, micro (hauteur estimée par la méthode YIN) et MIDI
- `src/components` : pages, portées en SVG et clavier
- `src/state` : clavier allumé et progression, conservée dans le navigateur

Les polices (Bodoni Moda, Figtree, Noto Music) sont incluses dans `src/fonts`.

## Licence

[MIT](LICENSE) pour le code. Les polices gardent leur licence OFL, jointe dans `public/licenses`.
