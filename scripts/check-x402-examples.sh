#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
check_dir=$(mktemp -d)
trap 'rm -rf "$check_dir"' EXIT

source_dir=static/code-examples/x402
page=docs/cow-protocol/integrate/x402-recovery.mdx
mkdir -p "$check_dir/$source_dir" "$check_dir/$(dirname "$page")"
cp "$source_dir"/{inspect.mjs,snippets.test.mjs} "$check_dir/$source_dir/"
cp "$page" "$check_dir/$page"
node - "$check_dir/static" <<'NODE'
const plugin = require('./prototype/x402-downloads.cjs')({siteDir: process.cwd()})
plugin.postBuild({outDir: process.argv[2]}).catch(error => {
  console.error(error)
  process.exitCode = 1
})
NODE
cd "$check_dir/$source_dir"
for example in quote withdraw; do
  cmp "$example.mjs" "$example.mts"
  node --check "$example.mjs"
done
if [[ -n "${X402_CHECK_NODE_MODULES:-}" ]]; then
  ln -s "$X402_CHECK_NODE_MODULES" node_modules
else
  npm init --yes >/dev/null
  npm install --ignore-scripts --no-audit --no-fund --package-lock=false \
    @x402/fetch@2.26.0 @x402/evm@2.26.0 @x402/core@2.26.0 viem
fi
node --check inspect.mjs
node --test snippets.test.mjs
