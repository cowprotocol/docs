# Inline EVM API example tests

The [API quickstart](../../../docs/cow-protocol/integrate/api.mdx) contains the curl examples and the JavaScript for Sepolia staging. The tests extract the JavaScript fences from the page and run them together as one ES module.

Use Node.js 22 or later. With the lockfile dependencies installed, run `npm test` in this directory. From the site root, `bash scripts/check-evm-api.sh` copies the page and test fixtures into a temporary project and installs the pinned dependencies.

The tests use a fixture key, a stubbed RPC, and stubbed Order Book responses. The public fixture key must never be funded. The suite checks the signed approval transaction, consent, the exact SDK signing vector, the UID printed before submission, and the single POST payload. It also covers an unverified quote and a lost POST response. See the [protocol sources](SOURCES.md) for the fixture provenance.

The same command also tests the [cancellation guide](../../../docs/build/guides/cancel-or-replace.mdx). That suite uses the SDK cancellation vector from the sibling `evm-cancel` directory and checks both the DELETE and on-chain snippets.
