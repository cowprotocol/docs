#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
check_dir=$(mktemp -d)
trap 'rm -rf "$check_dir"' EXIT
example=static/code-examples/evm-cancel
mkdir -p "$check_dir/$example" "$check_dir/docs/build/guides"
cp "$example"/{package.json,package-lock.json,snippets.test.mjs,test.cjs,vectors.json} \
  "$check_dir/$example/"
cp docs/build/guides/cancel-or-replace.mdx "$check_dir/docs/build/guides/"
cd "$check_dir/$example"
npm ci --ignore-scripts --no-audit --no-fund
npm test
