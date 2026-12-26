#!/usr/bin/env bash
# Refuse un déploiement incomplet ou non conforme à l'AGPL-3.0.
set -euo pipefail
cd "$(dirname "$0")"
fail=0
problem() { echo "BLOQUANT : $1" >&2; fail=1; }
value() { sed -n "s/^$1=//p" .env | tail -1; }

[ -f .env ] || { echo "BLOQUANT : .env absent, lancez init.sh" >&2; exit 1; }
[ -f secrets/cert.p12 ] || problem "certificat absent, lancez init.sh"

required="DOMAIN POSTGRES_PASSWORD NEXTAUTH_SECRET NEXT_PRIVATE_ENCRYPTION_KEY
  NEXT_PRIVATE_ENCRYPTION_SECONDARY_KEY NEXT_PRIVATE_SIGNING_PASSPHRASE NEXT_PUBLIC_SOURCE_CODE_URL"
case "$(value COMPOSE_FILE)" in
  *compose.nginx.yaml*) ;;
  *) required="$required ACME_EMAIL" ;;
esac
if [ "$(value GS1_INSTALLATION_PARTIELLE)" = true ]; then
  echo "ATTENTION : installation partielle, les e-mails ne partiront pas." >&2
  [ "$(value NEXT_PUBLIC_DISABLE_SIGNUP)" = true ] ||
    problem "une installation partielle exige NEXT_PUBLIC_DISABLE_SIGNUP=true"
else
  required="$required NEXT_PRIVATE_SMTP_HOST NEXT_PRIVATE_SMTP_FROM_ADDRESS NEXT_PUBLIC_SUPPORT_EMAIL"
fi

for key in $required; do
  case "$(value "$key")" in
    '' | *example.com | __GENERER__) problem "$key n'est pas renseigné dans .env" ;;
  esac
done

# Le code commercial de Documenso (packages/ee) exige un abonnement en production et ne peut
# pas être publié : il doit être absent du code, mais aussi de l'historique git publié.
root="$(git rev-parse --show-toplevel)"
[ ! -e "$root/packages/ee" ] || problem "packages/ee est présent"
if git -C "$root" grep -qE "from '@documenso/ee|\"@documenso/ee\"" -- apps packages; then
  problem "du code dépend encore de @documenso/ee"
fi
if [ "$(git rev-parse --is-shallow-repository)" = true ]; then
  problem "clone partiel : l'historique ne peut pas être vérifié (git fetch --unshallow)"
elif [ -n "$(git -C "$root" log --format=%h -1 HEAD -- packages/ee)" ]; then
  problem "l'historique git contient packages/ee : déployez le dépôt publié sans historique"
fi

[ -z "$(git status --porcelain)" ] || problem "des modifications ne sont pas validées dans git"

url="$(value NEXT_PUBLIC_SOURCE_CODE_URL)"
if [ -n "$url" ]; then
  commit="$(git rev-parse HEAD)"
  # Lecture anonyme : un dépôt privé ne donnerait pas accès au code aux utilisateurs.
  if ! GIT_TERMINAL_PROMPT=0 git -c credential.helper= ls-remote "$url" 2>/dev/null | grep -q "^$commit"; then
    problem "le commit $commit n'est pas en tête d'une branche ou d'un tag public de $url"
  fi
fi

[ "$fail" -eq 0 ] && echo "Vérifications réussies."
exit "$fail"
