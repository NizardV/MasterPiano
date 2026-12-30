#!/bin/bash
# Installé sur le serveur dans /usr/local/bin/masterpiano-deploy.
# Seule commande permise à la clé SSH de GitHub Actions : reçoit le site (tar.gz) sur l'entrée standard
# et le met en ligne d'un coup. Les cinq dernières versions restent dans releases/.
set -euo pipefail
umask 022

site=/var/www/masterpiano
archive=$(mktemp)
release=
trap 'rm -rf "$archive" ${release:+"$release"}' EXIT

# Au plus deux minutes et 50 Mo décompressés : ni connexion bloquée, ni disque rempli.
timeout 120 gzip -dc | head -c 50M > "$archive"
contents=$(tar -tvf "$archive")
if grep -qv '^[-d]' <<< "$contents"; then
  echo "Refusé : l'archive ne doit contenir que des fichiers et des dossiers." >&2
  exit 1
fi

# Une seule mise en ligne à la fois.
mkdir -p "$site/releases"
exec 9> "$site/.lock"
flock -w 60 9
release=$(mktemp -d "$site/releases/$(date -u +%Y%m%d-%H%M%S)-XXXX")
tar -xf "$archive" -C "$release" --no-same-owner --no-same-permissions
if [ ! -s "$release/index.html" ] || [ ! -d "$release/assets" ]; then
  echo "Refusé : index.html ou assets/ manque." >&2
  exit 1
fi
chmod -R u=rwX,go=rX "$release"

# Remplacer le lien par renommage évite tout instant sans site.
ln -sfn "$release" "$site/.next"
mv -T "$site/.next" "$site/current"
release_name=$(basename "$release")
release=

ls -1d "$site"/releases/*/ | sort -r | tail -n +6 | xargs -r rm -rf
echo "En ligne : $release_name"
