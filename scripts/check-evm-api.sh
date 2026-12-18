#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
check_dir=$(mktemp -d)
trap 'rm -rf "$check_dir"' EXIT
example=static/code-examples/evm-api
cancel_example=static/code-examples/evm-cancel
mkdir -p "$check_dir/$example" "$check_dir/$cancel_example" \
  "$check_dir/docs/cow-protocol/integrate" "$check_dir/docs/build/guides"
cp "$example"/{package.json,package-lock.json,snippets.test.mjs,cancel-snippets.test.mjs,signing-vector.json} \
  "$check_dir/$example/"
cp "$cancel_example/vectors.json" "$check_dir/$cancel_example/"
cp docs/cow-protocol/integrate/api.mdx "$check_dir/docs/cow-protocol/integrate/"
cp docs/build/guides/cancel-or-replace.mdx "$check_dir/docs/build/guides/"
cd "$check_dir/$example"
npm ci --ignore-scripts --no-audit --no-fund
npm test
