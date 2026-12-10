# EVM cancellation SDK example

The [cancellation guide](../../../docs/build/guides/cancel-or-replace.mdx) shows
the Sepolia staging SDK, raw HTTP, and on-chain examples.

From the site root, run `bash scripts/check-evm-cancel.sh` to exercise the
displayed SDK calls with an offline Order Book fixture and verify
invalidation against the published settlement artifact. Run
`bash scripts/check-evm-api.sh` for the guide's raw JavaScript snippets. Both
suites use `vectors.json` for the signing fixture. Never fund the public fixture
key. [Protocol sources](SOURCES.md)
