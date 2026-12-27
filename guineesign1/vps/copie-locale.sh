#!/usr/bin/env bash
# À lancer sur un autre ordinateur : y copie les sauvegardes du serveur.
# Usage : copie-locale.sh <serveur ssh> <dossier local>
# Une suppression sur le serveur n'est jamais répercutée ici. Les copies contiennent
# les documents et les clés : le disque de cet ordinateur doit être chiffré.
set -euo pipefail
server="${1:?serveur ssh}"
target="${2:?dossier local}"
umask 077
mkdir -p "$target"
rsync -rt --timeout=120 -e 'ssh -o BatchMode=yes -o ConnectTimeout=30' \
  --exclude '*.part' "$server:/opt/guineesign1/guineesign1/vps/backups/" "$target/"
# Garde les 30 plus récentes, plus le dossier mensuel.
for pattern in 'guineesign1-*.dump' 'config-*.tar'; do
  find "$target" -maxdepth 1 -name "$pattern" | sort -r | tail -n +31 | while IFS= read -r old; do rm -f "$old"; done
done
latest="$(find "$target" -maxdepth 1 -name 'guineesign1-*.dump' | sort | tail -n 1)"
[ -n "$latest" ] || { echo "Aucune sauvegarde reçue" >&2; exit 1; }
if [ -z "$(find "$latest" -mtime -2)" ]; then
  echo "La dernière sauvegarde a plus de deux jours : $latest" >&2
  exit 1
fi
echo "$(date '+%Y-%m-%d %H:%M') copie à jour : $(basename "$latest")"
