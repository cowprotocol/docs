# Solana SDK example

TypeScript example pinned to `@cowprotocol/sdk-trading-solana@2.0.0` and `@cowprotocol/sdk-order-book@4.7.0` for **staging on mainnet-beta, using real assets**. Default mode reads the deployment/accounts and a quote, then builds instructions without signing or sending. The executable flow is owner-funded, existing classic SPL WSOL → USDC, with owner = receiver. This CLI expects prepared accounts and a keypair wallet.

```sh
cd static/code-examples/solana-swap
npm ci --ignore-scripts
npm test
export RPC_URL='https://YOUR_MAINNET_BETA_RPC'
export OWNER_ADDRESS='YOUR_SOLANA_PUBLIC_KEY'
npm start
```

Use Node.js 22 or 24. Run the commands from the docs checkout root. The CLI shares the staging trading terms with the inline SDK quickstart and prints the expected buy amount and protected minimum in base units. Config pins staging's program, mainnet-beta's full genesis hash, token mints and decimals, 0.001 existing WSOL, 50 bps slippage and 20-minute validity. It passes explicit classic SPL Token program IDs for both mints to the SDK, uses them in mint and ATA checks, and passes the sell program ID when building approval. Optional authorized `API_BEARER_TOKEN` is passed privately if the API requires it. [SDK quickstart](/build/solana/quickstart-sdk)

For execution, prepare existing sell/buy ATAs, the protocol's USDC buffer, sufficient WSOL and native SOL for creation fee/order rent. Use a dedicated wallet/account with no other open orders. The sample refuses another app's delegate; its atomic approval replaces CoW's previous allowance with exactly this order's amount. This can disrupt other open orders relying on a larger allowance. Delegate is the versioned settlement state PDA, never the program ID.

Set `SOLANA_SECRET_KEY_FILE` to a private Solana CLI JSON keypair file (64 bytes), outside this directory and source control. Then explicitly run:

```sh
npm start -- --execute-user-funded --ack-real-assets
unset SOLANA_SECRET_KEY_FILE
```

This authorizes real mainnet-beta asset spending. The CLI never changes to sponsored execution because a quote advertises a funder. It uploads the exact built appData document in execute mode only, fetches blockhash + validity height, signs and verifies the transaction, and exclusively saves `solana-state.json` before a single RPC send. `maxRetries: 0` disables node rebroadcast retries; web3.js HTTP 429 retries are disabled. The SDK order-book client also uses `numOfAttempts: 1`. Application tracking retries remain bounded and separate.

Resume with `npm start`, no execution flags or key. `STATE_FILE` selects an existing journal. Preserve it until signature/PDA/UID and any fills are reconciled. An RPC timeout or blockheight error can follow a successful landing; the code never rebuilds/re-signs automatically. A persistent 404 also does not prove failure. Do not choose a new state path to evade duplicate prevention. The state contains public identifiers and the encoded intent, never a private key or signed transaction payload.

The tracker checks all trade pages and verifies finalized legacy and version-0 settlement receipts. For RPC error `-32015` or a newer receipt version, it pauses with the settlement signature and leaves the journal intact. Follow [version-aware manual verification](/cow-protocol/integrate/solana#unsupported-settlement-version). At the indexed top-level `BeginSettle`, it matches the saved order PDA, sell account and summed pulls. It follows the reciprocal `FinalizeSettle` link and matches the buy account and push amount at the same order ordinal. It also compares exact WSOL debit and USDC credit deltas for the transaction. Null finalized lookups are retried within the bounded tracking budget because indexing can precede RPC visibility. After budget exhaustion, keep the identifiers and resume, using a history-capable RPC if needed. Failed transactions, incomplete pairs, missing balances or mismatched evidence stop verification for inspection. Expired and cancelled orders can have prior fills.

Tests compile against the pinned packages and exercise SDK quote/build/encoding, independent intent hashes and PDAs, SPL decoding and approval, signatures and sponsor slots, single-attempt transports, the read-only and owner-funded CLI, recovery, indexing and settlement evidence. Transport calls use local fixtures, including a lost RPC response followed by keyless resume. Public fixture keys must never be funded. CI uses Node 22 and installs with scripts disabled. SPL's optional native bigint acceleration falls back to JavaScript.

See `SOURCES.md` for exact source versions and dated read-only deployment observations. Live creation, sponsor acceptance and settlement are separate acceptance checks.

Both quickstarts show all the code in numbered steps. The local examples use a dedicated keypair after review and print the recovery identifiers before sending. The snippet suite compares the API transaction with the pinned SDK and checks that uncertain responses preserve the identifiers. The SDK fixture drops the sponsored response and checks for one POST followed by UID and PDA lookups. [SDK quickstart](/build/solana/quickstart-sdk) · [API quickstart](/build/solana/quickstart-api)

From the docs checkout root, run `npm run test:solana-swap` to check the printed tracking, PDA-owner and Squads examples. Read-only fixtures exercise indexed status and fills, the order account, the receiver ATA, and Squads multisig permissions. The Squads tests also decode creation instructions and compare the unsigned cancellation bytes. Executing the CPI, collecting vault approvals, submitting a proposal or observing a fill requires a separate integration test. With the locked npm packages already cached, use `npm_config_offline=true npm run test:solana-swap`.
