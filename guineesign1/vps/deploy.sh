#!/usr/bin/env bash
# Vérifie, construit, sauvegarde puis met en service le commit courant.
set -euo pipefail
cd "$(dirname "$0")"
./check.sh

GS1_COMMIT="$(git rev-parse HEAD)"
GS1_VERSION="$(git rev-parse --short=12 HEAD)"
export GS1_COMMIT GS1_VERSION

docker image inspect "guineesign1:$GS1_VERSION" > /dev/null 2>&1 ||
  docker build -f ../../docker/Dockerfile -t "guineesign1:$GS1_VERSION" ../..

if [ -n "$(docker compose ps -q --status running database)" ]; then
  ./backup.sh
fi

docker compose up -d --wait
echo "En service : https://$(sed -n 's/^DOMAIN=//p' .env) (version $GS1_VERSION)"
