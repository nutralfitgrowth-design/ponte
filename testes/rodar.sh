#!/bin/sh
# Todos os testes. Uso: ./testes/rodar.sh [pasta-das-imagens]
set -e
cd "$(dirname "$0")/.."
[ -d node_modules/puppeteer-core ] || npm install --no-audit --no-fund
npm run -s teste
npm run -s teste:navegador -- "$@"
npm run -s teste:gerenciado -- "$@"
