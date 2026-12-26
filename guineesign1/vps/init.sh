#!/usr/bin/env bash
# Crée .env (secrets aléatoires) et un certificat de signature auto-signé.
# N'écrase jamais un fichier existant.
set -euo pipefail
cd "$(dirname "$0")"
umask 077

if [ ! -f .env ]; then
  while IFS= read -r line; do
    case "$line" in
      *=__GENERER__) printf '%s=%s\n' "${line%%=*}" "$(openssl rand -hex 32)" ;;
      *) printf '%s\n' "$line" ;;
    esac
  done < env.example > .env
  echo "Créé : .env (complétez DOMAIN, ACME_EMAIL, SMTP, SUPPORT_EMAIL et SOURCE_CODE_URL)"
fi

mkdir -p secrets
if [ ! -f secrets/cert.p12 ]; then
  CERT_PASS="$(sed -n 's/^NEXT_PRIVATE_SIGNING_PASSPHRASE=//p' .env)"
  export CERT_PASS
  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' EXIT
  openssl req -x509 -newkey rsa:3072 -sha256 -days 1095 -nodes \
    -subj "/C=GN/L=Conakry/O=GuineeSign1/CN=GuineeSign1" \
    -keyout "$tmp/key.pem" -out "$tmp/cert.pem" 2>/dev/null
  openssl pkcs12 -export -inkey "$tmp/key.pem" -in "$tmp/cert.pem" -out secrets/cert.p12 -passout env:CERT_PASS
  echo "Créé : secrets/cert.p12 (auto-signé, 3 ans)"
fi

# L'application tourne avec l'utilisateur 1001 dans le conteneur.
if [ "$(id -u)" -eq 0 ]; then
  chown 1001:1001 secrets/cert.p12
else
  echo "À faire : sudo chown 1001:1001 $(pwd)/secrets/cert.p12"
fi
