#!/usr/bin/env bash
# Enregistre la clé Groq de l'assistant dans le .env local, sans l'afficher.
set -euo pipefail
cd "$(dirname "$0")/../.."

[ -f .env ] || { echo "Fichier .env introuvable dans $PWD" >&2; exit 1; }

printf 'Collez la clé Groq (elle ne s’affiche pas), puis Entrée : '
read -rs GROQ_KEY
echo

[[ "$GROQ_KEY" =~ ^gsk_[A-Za-z0-9]+$ ]] || { echo "Ce n'est pas une clé Groq : elle commence par gsk_" >&2; exit 1; }

# La clé passe par l'entrée standard pour ne pas apparaître dans la liste des programmes.
status="$(printf 'header = "Authorization: Bearer %s"\n' "$GROQ_KEY" |
  curl -s -m 20 -o /dev/null -w '%{http_code}' -K - https://api.groq.com/openai/v1/models || true)"

case "$status" in
  200) echo 'Clé acceptée par Groq.' ;;
  401 | 403) echo 'Groq refuse cette clé. Rien n’a été modifié.' >&2; exit 1 ;;
  *) echo "Groq n'a pas pu être vérifié (réponse $status). La clé est enregistrée quand même." ;;
esac

umask 077
tmp="$(mktemp)"
trap 'rm -f "$tmp"' EXIT
grep -v '^GROQ_API_KEY=' .env > "$tmp" || true
printf 'GROQ_API_KEY="%s"\n' "$GROQ_KEY" >> "$tmp"
cat "$tmp" > .env

echo 'Clé enregistrée. Redémarrez la plateforme pour l’utiliser.'
