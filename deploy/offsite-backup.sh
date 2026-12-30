#!/bin/sh
# Copie les sauvegardes de MasterPiano vers Google Drive, chiffrées par rclone (remote « gdrive-chiffre »).
# Lancé chaque nuit par masterpiano-offsite.timer. Voir README.md.
set -u
source="${BACKUP_DIR:-$HOME/masterpiano/backups}"
remote="${OFFSITE_REMOTE:-gdrive-chiffre:masterpiano}"
# Les alertes passent par le même salon Discord que celles de Vigil.
alert_env="${ALERT_ENV_FILE:-$HOME/vigil/vigil.env}"

fail() {
  echo "Échec : $1" >&2
  url="$(grep -E '^DISCORD_WEBHOOK_SYSTEM=' "$alert_env" 2>/dev/null | cut -d= -f2-)"
  if [ -n "$url" ]; then
    curl -fsS -m 10 -H 'Content-Type: application/json' \
      -d "{\"content\":\"⚠️ MasterPiano, copie des sauvegardes hors du VPS : $1\",\"allowed_mentions\":{\"parse\":[]}}" \
      "$url" > /dev/null || echo "L'alerte n'est pas partie non plus." >&2
  fi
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
