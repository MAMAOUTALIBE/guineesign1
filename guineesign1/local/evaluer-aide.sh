#!/usr/bin/env bash
# Mesure l'aide avec les questions de contrôle. Ajouter --assistant pour interroger aussi Groq (environ 15 minutes).
set -euo pipefail
cd "$(dirname "$0")/../.."

set -a
# shellcheck disable=SC1091
. ./.env
set +a

npx tsx guineesign1/local/aide/evaluer.mts "$@"
