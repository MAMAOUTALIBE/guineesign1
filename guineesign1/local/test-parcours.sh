#!/usr/bin/env bash
# Rejoue le parcours fictif contre l'application locale (http://localhost:3100).
# Usage : guineesign1/local/test-parcours.sh [dossier_de_sortie]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
export GS1_OUT="${1:-$(mktemp -d)}" CI=true NODE_OPTIONS='--import tsx'
mkdir -p "$GS1_OUT"
GS1_OUT="$(cd "$GS1_OUT" && pwd)"
. "$HOME/.nvm/nvm.sh" --no-use
nvm use 24 >/dev/null
APP="$ROOT/packages/app-tests"
SPEC="$APP/e2e/gs1-parcours-fr.tmp.spec.ts"
trap 'rm -f "$SPEC"' EXIT
# Le test doit être dans e2e/ pour résoudre les imports ; il est retiré à la fin.
sed "s#'../fixtures/#'./fixtures/#" "$ROOT/guineesign1/local/tests/parcours-fr.spec.ts" > "$SPEC"
cd "$APP"
npx playwright test --project=ui --workers=1 --retries=0 --reporter=list --output="$GS1_OUT/playwright" gs1-parcours-fr.tmp
echo "Résultats : $GS1_OUT"
