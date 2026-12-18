#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
check_dir=$(mktemp -d)
trap 'rm -rf "$check_dir"' EXIT
cp static/code-examples/widget/{package.json,package-lock.json,tsconfig.json,vite.config.ts,playwright.config.ts,playwright.live.config.ts,index.html,react.html} "$check_dir/"
cp -R static/code-examples/widget/{src,tests} "$check_dir/"
cd "$check_dir"
npm ci --ignore-scripts --no-audit --no-fund
if [[ "${INSTALL_WIDGET_BROWSER:-0}" == "1" ]]; then
  ./node_modules/.bin/playwright install --with-deps chromium
fi
npm test
