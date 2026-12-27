#!/usr/bin/env bash
# Sauvegarde PostgreSQL (documents inclus), .env et certificat.
# Une par jour pendant 30 jours, puis la première de chaque mois pendant un an.
# Le dossier backups/ doit aussi être copié hors du serveur : voir copie-locale.sh.
set -euo pipefail
cd "$(dirname "$0")"
umask 077
mkdir -p backups/mensuel
stamp="$(date +%Y%m%d-%H%M%S)"
file="backups/guineesign1-$stamp.dump"
config="backups/config-$stamp.tar"
# Les variables de version ne servent pas ici, mais compose les exige pour lire le fichier.
export GS1_VERSION="${GS1_VERSION:-none}" GS1_COMMIT="${GS1_COMMIT:-none}"
docker compose exec -T database sh -c 'pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB"' > "$file.part" < /dev/null
docker compose exec -T database pg_restore --list < "$file.part" > /dev/null
mv "$file.part" "$file"
# Sans .env (clés de chiffrement) ni certificat, la base restaurée serait inutilisable.
# Le certificat n'est lisible que par l'application : lecture depuis un conteneur.
docker run --rm --network none -v "$PWD/.env:/s/.env:ro" -v "$PWD/secrets:/s/secrets:ro" postgres:15 \
  tar -C /s -cf - .env secrets > "$config.part" < /dev/null
tar -tf "$config.part" | grep -q 'secrets/cert.p12'
mv "$config.part" "$config"
for f in "$file" "$config"; do
  name="$(basename "$f")"
  kind="${name%%-*}"
  if ! compgen -G "backups/mensuel/$kind-${stamp:0:6}*" > /dev/null; then ln "$f" "backups/mensuel/$name"; fi
done
find backups -maxdepth 1 \( -name 'guineesign1-*.dump' -o -name 'config-*.tar' \) -mtime +30 -delete
find backups/mensuel -type f -mtime +366 -delete
echo "Sauvegarde : $file"
