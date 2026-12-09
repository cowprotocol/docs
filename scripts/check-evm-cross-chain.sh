#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
check_dir=$(mktemp -d)
trap 'rm -rf "$check_dir"' EXIT
example=static/code-examples/evm-cross-chain
mkdir -p "$check_dir/$example" "$check_dir/docs/build/advanced"
cp "$example"/{package.json,package-lock.json,test.mjs} "$check_dir/$example/"
cp docs/build/advanced/cross-chain-swaps.mdx "$check_dir/docs/build/advanced/"
cd "$check_dir/$example"
npm ci --ignore-scripts --no-audit --no-fund
npm test
