# MasterPiano

Application web en français pour apprendre la théorie musicale au piano.

- 32 leçons, du repérage des touches aux modulations, avec portées dessinées et exemples sonores
- 10 types d'exercices à niveaux : lecture, touches, intervalles, armures, accords, gammes, oreille, cadences, rythme
- Explorateur de gammes et d'accords, cycle des quintes, métronome
- Jeu à la souris, au clavier d'ordinateur, au micro (une note à la fois) ou en MIDI (Chrome, Edge)

## Lancer

Ouvrir `index.html` dans un navigateur. Aucune installation ni compilation.

## Mettre en ligne

L'application est un site statique servi par nginx, en ligne sur https://piano.nizard.dev, avec la configuration de `deploy/nginx.conf`.
Pour envoyer une nouvelle version sur le serveur (alias SSH `vps`) :

```powershell
powershell -ExecutionPolicy Bypass -File deploy\deploy.ps1
```

Le micro et le MIDI exigent le HTTPS.

## Technique

HTML, CSS et JavaScript sans dépendance ni compilation. Les portées sont générées en SVG,
le son est synthétisé avec Web Audio, la hauteur des notes au micro est estimée par une méthode de type YIN.
Les polices (Bodoni Moda, Figtree, Noto Music, licence OFL) sont incluses dans `fonts/`. La progression est conservée dans le navigateur.

## Licence

[MIT](LICENSE) pour le code. Les polices gardent leur licence OFL, jointe dans `fonts/`.
