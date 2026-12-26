#!/usr/bin/env bash
# Sauvegarde PostgreSQL (documents inclus), conservée 14 jours.
# Les sauvegardes, .env et secrets/ doivent aussi être copiés hors du serveur.
set -euo pipefail
cd "$(dirname "$0")"
umask 077
mkdir -p backups
file="backups/guineesign1-$(date +%Y%m%d-%H%M%S).dump"
# Les variables de version ne servent pas ici, mais compose les exige pour lire le fichier.
export GS1_VERSION="${GS1_VERSION:-none}" GS1_COMMIT="${GS1_COMMIT:-none}"
docker compose exec -T database sh -c 'pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB"' > "$file.part"
docker compose exec -T database pg_restore --list < "$file.part" > /dev/null
mv "$file.part" "$file"
find backups -name 'guineesign1-*.dump' -mtime +14 -delete
echo "Sauvegarde : $file"
