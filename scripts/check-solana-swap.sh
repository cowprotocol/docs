#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
check_dir=$(mktemp -d)
trap 'rm -rf "$check_dir"' EXIT
example=static/code-examples/solana-swap
pages=docs/build/solana
tracking=docs/cow-protocol/integrate
mkdir -p "$check_dir/$example" "$check_dir/$pages" "$check_dir/$tracking"
cp "$example"/{package.json,package-lock.json,tsconfig.json,config.ts,swap.ts,track.ts,test.mjs,quickstart-snippets.test.mjs,tracking-snippets.test.mjs} \
  "$check_dir/$example/"
cp "$pages"/quickstart-{api,sdk}.mdx "$check_dir/$pages/"
cp "$tracking/solana.mdx" "$check_dir/$tracking/"
cp scripts/{solana-guide-examples,solana-wallet-examples}.test.mjs \
  "$pages"/{guides/place-orders,guides/trade-from-a-squads-vault,concepts/approvals}.mdx \
  "$check_dir/$example/"
cd "$check_dir/$example"
npm ci --ignore-scripts --no-audit --no-fund
npm test
node --test solana-guide-examples.test.mjs solana-wallet-examples.test.mjs
