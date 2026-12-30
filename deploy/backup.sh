#!/bin/sh
# Sauvegarde la base au démarrage puis chaque jour, et garde les 14 derniers jours.
umask 077
while true; do
  file="/backups/masterpiano-$(date +%Y-%m-%d_%H%M%S).dump"
  # Le nom définitif n'apparaît que si la sauvegarde est complète.
  if pg_dump --format=custom --file="$file.partial"; then
    # Lisible par le propriétaire du dossier, qui lance la copie hors du serveur.
    chown "$(stat -c %u:%g /backups)" "$file.partial"
    mv "$file.partial" "$file"
    echo "Sauvegarde créée : $file"
    find /backups -name 'masterpiano-*.dump' -mtime +14 -delete
  else
    echo "La sauvegarde a échoué" >&2
  fi
  sleep 86400
done
