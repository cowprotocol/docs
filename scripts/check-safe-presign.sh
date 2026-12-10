#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
check_dir=$(mktemp -d)
trap 'rm -rf "$check_dir"' EXIT
source_dir=static/code-examples/safe-presign
page=docs/build/guides/trade-from-a-safe.mdx
mkdir -p "$check_dir/$source_dir" "$check_dir/$(dirname "$page")"
cp "$source_dir"/{package.json,package-lock.json} "$check_dir/$source_dir/"
cp "$source_dir"/{snippets.test.cjs,test.cjs} "$check_dir/$source_dir/"
cp "$page" "$check_dir/$page"
cd "$check_dir/$source_dir"
npm ci --ignore-scripts --no-audit --no-fund
npm test
