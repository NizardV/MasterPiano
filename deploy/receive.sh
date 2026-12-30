#!/bin/bash
# Installé sur le serveur dans /usr/local/bin/masterpiano-deploy.
# Seule commande permise à la clé SSH de GitHub Actions. Selon la demande :
# - rien : reçoit le site (tar.gz) sur l'entrée standard et le met en ligne d'un coup.
#   Les cinq dernières versions restent dans releases/ ;
# - « api sha256:… » : met à jour le serveur de comptes avec cette image du dépôt.
#   L'entrée standard contient le jeton temporaire de GitHub, qui n'est pas conservé.
set -euo pipefail
umask 022

deploy_api() {
  local image="ghcr.io/nizardv/masterpiano-api@$1" previous='' other
  cd "${MASTERPIANO_HOME:-$HOME/masterpiano}"
  exec 9> .lock
  flock -w 60 9

  DOCKER_CONFIG=$(mktemp -d)
  export DOCKER_CONFIG
  trap 'rm -rf "$DOCKER_CONFIG"' EXIT
  timeout 20 head -c 4096 | docker login ghcr.io -u nizardv --password-stdin > /dev/null 2>&1
  docker pull -q "$image"

  if [ -f image.env ]; then previous=$(sed -n 's/^MASTERPIANO_IMAGE=//p' image.env); fi
  if start_api "$image"; then
    # Garde la version précédente pour un retour rapide.
    for other in $(docker image ls ghcr.io/nizardv/masterpiano-api --format '{{.Repository}}@{{.Digest}}'); do
      [ "$other" = "$image" ] || [ "$other" = "$previous" ] || docker image rm "$other" > /dev/null || true
    done
    echo "Serveur de comptes à jour : $1"
    return
  fi
  echo "Le nouveau serveur ne répond pas." >&2
  if [ -n "$previous" ] && start_api "$previous"; then echo "Version précédente remise en place." >&2; fi
  exit 1
}

start_api() {
  echo "MASTERPIANO_IMAGE=$1" > image.env
  docker compose --env-file .env --env-file image.env up -d > /dev/null 2>&1 || return 1
  local i
  for i in $(seq 30); do
    if curl -fs -m 3 http://127.0.0.1:8091/api/health > /dev/null; then return 0; fi
    sleep 2
  done
  return 1
}

request=${SSH_ORIGINAL_COMMAND:-}
if [[ $request =~ ^api\ (sha256:[0-9a-f]{64})$ ]]; then
  deploy_api "${BASH_REMATCH[1]}"
  exit 0
elif [ -n "$request" ]; then
  echo "Refusé : demande inconnue." >&2
  exit 1
fi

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
