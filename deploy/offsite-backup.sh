#!/bin/sh
# Copie les sauvegardes de MasterPiano vers Google Drive, chiffrées par rclone (remote « gdrive-chiffre »).
# Lancé chaque nuit par masterpiano-offsite.timer. Voir README.md.
set -u
source="${BACKUP_DIR:-$HOME/masterpiano/backups}"
remote="${OFFSITE_REMOTE:-gdrive-chiffre:masterpiano}"
# Les alertes passent par les notifications de Vigil, installé sur le même serveur.
vigil="${VIGIL_DIR:-$HOME/vigil}"

fail() {
  echo "Échec : $1" >&2
  (cd "$vigil" && docker compose --env-file vigil.env exec -T web \
    python manage.py send_notification "MasterPiano : copie des sauvegardes en échec" "$1" < /dev/null) ||
    echo "L'alerte n'est pas partie non plus." >&2
  exit 1
}

# S'arrêter ici évite aussi d'effacer les copies distantes quand il n'y en a plus de nouvelles.
[ -n "$(find "$source" -name 'masterpiano-*.dump' -mtime -2 2>/dev/null)" ] ||
  fail "aucune sauvegarde de moins de deux jours."

rclone copy --max-age 3d --include 'masterpiano-*.dump' "$source" "$remote" ||
  fail "l'envoi a échoué, voir journalctl -u masterpiano-offsite."

rclone delete --min-age 30d --include 'masterpiano-*.dump' "$remote" ||
  fail "les copies de plus de 30 jours n'ont pas pu être effacées."

echo "Copie terminée"
