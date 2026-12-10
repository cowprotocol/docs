#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
check_dir=$(mktemp -d)
trap 'rm -rf "$check_dir"' EXIT
example=static/code-examples/evm-swap
mkdir -p "$check_dir/$example" "$check_dir/docs/cow-protocol/integrate" \
  "$check_dir/docs/build/guides"
cp "$example"/{package.json,package-lock.json,snippets.test.mjs} "$check_dir/$example/"
cp docs/cow-protocol/integrate/sdk.mdx "$check_dir/docs/cow-protocol/integrate/"
cp docs/build/guides/track-an-order.mdx "$check_dir/docs/build/guides/"
cd "$check_dir/$example"
npm ci --ignore-scripts --no-audit --no-fund
npm test
