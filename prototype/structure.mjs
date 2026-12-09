// Single source of truth for the navigation prototype.
// `node prototype/generate.mjs` turns this file into:
//   - sidebars.generated.json      (one sidebar per tab)
//   - docs/<path>.mdx              (a stub for every page that does not exist yet)
//   - src/prototype/map.json       (page navigation and migration metadata)
//
// To try a different structure: move, rename or delete a line here, then regenerate.

import { ORDER_BOOK_DOC_ID, orderBookOperations, renderOrderBookReference } from './render-order-book.mjs'
import { SOLANA_ORDER_BOOK_DOC_ID, solanaOrderBookOperations, renderSolanaOrderBookReference } from './render-solana-order-book.mjs'

export function renderOrderBookReferences() {
  return [renderOrderBookReference(), renderSolanaOrderBookReference()]
}

// E: an existing page placed in a new slot. `id` is its Docusaurus doc id.
//    status: 'as-is' (default) | 'rework'.  absorbs: ids of pages merged into it.
export const E = (label, id, o = {}) => ({ kind: 'existing', label, id, ...o })
// N: a page that does not exist yet. `path` is its file path under docs/ and its doc id.
//    real: true means the page is hand-written and the generator leaves it alone.
export const N = (label, path, o = {}) => ({ kind: 'new', label, path, ...o })
// G: a sidebar group with no page of its own.
export const G = (label, children, o = {}) => ({ kind: 'group', label, children, ...o })
// R: a shortcut to a page that lives in another tab.
export const R = (label, to) => ({ kind: 'ref', label, to })
// S: the EVM / Solana switch at the top of the two Build sidebars. `active` is the side
// this sidebar belongs to. The targets are the two track overviews.
export const S = (active) => ({ kind: 'switch', active })
export const chainTracks = { evm: { label: 'EVM', href: '/build' }, solana: { label: 'Solana', href: '/build/solana' } }

const cp = 'cow-protocol'

export const tabs = {
  // ───────────────────────────────────────────────────────────── Protocol
  protocol: [
    G('Introduction', [
      N('What is CoW Protocol', `${cp}/README`, {
        real: true, type: 'Concept',
        note: 'Authored protocol/app distinction, actors and intent-to-settlement overview with direct links to completed integration paths.',
      }),
      N('Tutorials', 'tutorials/README', { real: true, type: 'Landing' }),
    ]),
    G('Core ideas', [
      N('Intents', `${cp}/concepts/introduction/intents`, { real: true, type: 'Concept' }),
      N('Batch auctions and the solver competition', `${cp}/concepts/introduction/fair-combinatorial-auction`, {
        real: true, type: 'Concept',
        note: 'Authored against official selection/scoring code and accepted competition policy; direction-level references, greedy selection and enforcement scopes are explicit.',
      }),
      E('Solvers', `${cp}/concepts/introduction/solvers`),
      E('Coincidence of wants', `${cp}/concepts/how-it-works/coincidence-of-wants`),
      N('Life of an order', `${cp}/concepts/how-it-works/flow-of-an-order`, {
        real: true, type: 'Concept',
        note: 'Authored canonical walkthrough with hypothetical net amounts, quote versus bound, and fill/cancel/expiry/verification outcomes.',
      }),
    ]),
    G('Why it matters', [
      E('MEV protection', `${cp}/concepts/benefits/mev-protection`),
      E('Price improvement and surplus', `${cp}/concepts/benefits/price-improvement`, {
        note: 'Worked sell, buy and partial fills distinguish surplus over the limit from improvement over a quote.',
      }),
    ]),
    G('Trading', [
    N('Order types and capabilities', 'protocol/order-types', {
      real: true, type: 'Concept',
      note: 'Authored chooser for EVM and Solana trade terms, wallet authorization, EVM conditional orders, settlement capabilities and asset routes.',
      sources: [`${cp}/concepts/order-types/market-orders`, `${cp}/concepts/order-types/limit-orders`],
    }),
    E('Market orders', `${cp}/concepts/order-types/market-orders`),
    E('Limit orders', `${cp}/concepts/order-types/limit-orders`),
    E('Fees', 'governance/fees/fees', { note: 'Moves here from Governance.' }),
    ]),
    G('Architecture', [
      E('Overview', `${cp}/tutorials/arbitrate/README`, { note: 'Filed today under Tutorials › Arbitrate auctions.' }),
      E('Order book', `${cp}/tutorials/arbitrate/orderbook`),
      E('Autopilot', `${cp}/tutorials/arbitrate/autopilot`),
      N('Smart contracts at a glance', 'protocol/architecture/smart-contracts', {
        real: true, type: 'Concept',
        purpose: 'Trace an EVM settlement through its contracts and distinguish fixed addresses from solver permissions.',
        sources: [`${cp}/reference/contracts/core/README`, `${cp}/reference/contracts/periphery/README`],
      }),
    ]),
    G('Security', [
    N('Security and guarantees', 'protocol/security', {
      real: true, type: 'Concept',
      purpose: 'What a trader or integrator can rely on, and what enforces it.',
      covers: [
        'What the settlement contract enforces on every trade',
        'What solvers can and cannot do with an order',
        'What the competition rules and solver bonds enforce off-chain',
        'Audits, bug bounty and known issues',
      ],
      sources: [`${cp}/reference/contracts/core/README`],
    }),
    ]),
    G('Apps', [
      G('CoW Swap', [
        E('Overview and supported wallets', `${cp}/tutorials/cow-swap/README`),
        E('Swap', `${cp}/tutorials/cow-swap/swap`),
        E('Limit orders', `${cp}/tutorials/cow-swap/limit`),
        E('TWAP orders', `${cp}/tutorials/cow-swap/twap`),
        E('Native tokens', `${cp}/tutorials/cow-swap/native`, {
          note: 'The developer half of this page moves to Build › Trade native tokens.',
        }),
        E('Cross-chain swaps', `${cp}/tutorials/cow-swap/swap-and-bridge`),
      ]),
      G('CoW Explorer', [
        E('Viewing orders', `${cp}/tutorials/cow-explorer/README`),
        E('By order', `${cp}/tutorials/cow-explorer/order`),
        E('By user address', `${cp}/tutorials/cow-explorer/address`),
        E('By batch auction', `${cp}/tutorials/cow-explorer/batch-auction`),
      ]),
    ]),
  ],

  // ───────────────────────────────────────────────────────────── Build
  build: [
    S('evm'),
    G('Get started', [
      N('Overview', 'build/README', { real: true, type: 'Landing' }),
      N('Quickstart: SDK', `${cp}/integrate/sdk`, {
        real: true, type: 'Quickstart',
        note: 'Authored EVM quickstart with pinned runnable Sepolia/staging example and offline checks. Live settlement requires opt-in QA. Earlier Solana examples preserved in Integrate on Solana.',
      }),
      N('Quickstart: API', `${cp}/integrate/api`, {
        real: true, type: 'Quickstart',
        note: 'Authored EVM raw-API quickstart with inline curl and JavaScript snippets, pinned ethers 6.15.0, EIP-712 signing and UID recovery tested offline. Sepolia staging only. Earlier Solana API instructions preserved in Integrate on Solana.',
      }),
      N('Networks and environments', 'build/get-started/networks-and-environments', {
        real: true,
        type: 'Concept',
        purpose: 'Where to send requests: which networks exist, and how production differs from staging.',
        covers: [
          'Production and staging (barn): what differs and when to use each',
          'Base URL and chain ID for every network',
          'Testnets',
          'Explorer links per environment',
        ],
        sources: [`${cp}/integrate/api`, `${cp}/integrate/solana`],
      }),
      N('API access and rate limits', 'build/get-started/api-access', {
        real: true,
        type: 'Concept',
        purpose: 'Choose the EVM or Solana Order Book base URL, configure access and handle throttled requests.',
        sources: [`${cp}/integrate/x402`],
      }),
      E('Building on CoW Protocol', `${cp}/tutorials/building`),
      N('Example projects', 'build/get-started/examples', {
        real: true,
        type: 'Guide',
        purpose: 'Find the checked-in CoW trading, wallet and Widget examples and run their fixture checks.',
      }),
    ]),
    G('Core concepts', [
      E('Anatomy of an order', `${cp}/reference/core/intents/README`, {
        note: 'Explains the 12 EVM order fields, Order Book defaults and balance modes, and the owner and UID using a pinned offline vector.',
      }),
      E('Quotes, fees and slippage', `${cp}/concepts/how-it-works/how-intents-are-formed`, {
        note: 'Includes the EVM quote request, quality and deadlines, pinned streaming behavior, and offline worked sell and buy amounts.',
      }),
      N('Signing and wallet types', 'build/concepts/signing', {
        real: true, type: 'Concept',
        purpose: 'Which signing scheme to use for which kind of wallet.',
        covers: [
          'Externally owned accounts: typed-data signatures',
          'Smart-contract wallets: ERC-1271',
          'Pre-sign: approving an order with a transaction',
          'Signing outside the SDK: build the order here, sign it elsewhere',
          'A decision table, and a link to the full specification',
        ],
        sources: [`${cp}/reference/core/signing-schemes`],
      }),
      N('Approvals and balances', 'build/concepts/approvals', {
        real: true,
        type: 'Concept',
        purpose: 'Check the sell-token balance and Vault Relayer allowance before authorizing an EVM order.',
        sources: [`${cp}/reference/contracts/core/vault-relayer`],
      }),
      N('appData', 'build/concepts/app-data', {
        real: true,
        type: 'Concept',
        purpose: 'Build, hash and register the exact appData document for an EVM order.',
        sources: [`${cp}/reference/core/intents/app-data`],
      }),
    ]),
    G('Trading guides', [
      N('Place swap and limit orders', 'build/guides/place-orders', {
        real: true,
        type: 'Guide',
        purpose: 'Choose EVM order amounts, expiry and receiver, then save the final UID for recovery.',
        sources: [`${cp}/integrate/api`, `${cp}/integrate/sdk`],
      }),
      N('Track an order: lifecycle and statuses', 'build/guides/track-an-order', {
        real: true,
        type: 'Guide',
        purpose: 'What happens to an order after you post it, and how to follow it to the end.',
        covers: [
          'Order states and the transitions between them',
          'Polling: which endpoint, how often, when to stop',
          'Partial fills and executed amounts',
          'Finding the trades and the settlement transaction',
          'Expiry, and what to tell the user',
          'Linking to CoW Explorer',
        ],
        sources: [`${cp}/tutorials/cow-explorer/order`, `${cp}/integrate/solana`],
      }),
      N('Cancel or replace an order', 'build/guides/cancel-or-replace', {
        real: true,
        type: 'Guide',
        purpose: 'How to cancel an open order, and what cancellation can and cannot guarantee.',
        covers: [
          'Off-chain and on-chain cancellation: when to use each',
          'Why a cancellation may come too late',
          'Cancelling several orders at once',
          'Replacing an order',
        ],
        sources: ['partials/_cancellation_offchain_versus_onchain.mdx', 'partials/_cancellation_not_guaranteed.mdx'],
      }),
      N('Trade native tokens', 'build/guides/native-tokens', {
        real: true,
        type: 'Guide',
        purpose: 'Choose an EVM path for wrapped-token sells, EthFlow native sells and native payouts.',
        sources: [`${cp}/tutorials/cow-swap/native`, `${cp}/reference/contracts/periphery/eth_flow`],
      }),
      N('Trade from a Safe', 'build/guides/trade-from-a-safe', {
        real: true, type: 'Guide',
        purpose: 'How a multisig places, tracks and cancels an order.',
        covers: [
          'Which signing scheme a Safe uses',
          'Collecting owner signatures before the quote and the order expire',
          'Submitting and tracking the order',
          'Cancelling',
        ],
        sources: [`${cp}/reference/core/signing-schemes`, `${cp}/tutorials/cow-swap/twap`],
      }),
      N('Trade from a smart contract', 'build/guides/trade-from-a-contract', {
        real: true,
        type: 'Guide',
        purpose: 'Authorize orders owned by an EVM contract using ERC-1271 or on-chain pre-signing.',
        sources: [`${cp}/reference/core/signing-schemes`, `${cp}/reference/contracts/core/README`],
      }),
      E('Partner fees', 'governance/fees/partner-fee', {
        note: 'Explains EVM partner-fee metadata, SDK and HTTP quoting, signed amounts, and how to reconcile recorded fees and payouts.',
      }),
    ]),
    G('Advanced features', [
      N('Choose a mechanism', 'build/advanced/choose-a-mechanism', {
        real: true,
        type: 'Concept',
        purpose: 'Choose hooks, ComposableCoW, flash loans or atomic bundles for an EVM integration.',
        sources: [`${cp}/reference/core/intents/hooks`, `${cp}/concepts/order-types/wrappers`],
      }),
      E('CoW Hooks', `${cp}/concepts/order-types/cow-hooks`, {
        note: 'Covers target authorization, first-fill pre-hooks, per-fill post-hooks and outcome verification.',
        children: [E('Build a Hook dApp', `${cp}/tutorials/hook-dapp/hook-dapp`)],
      }),
      E('Programmatic orders', `${cp}/concepts/order-types/programmatic-orders`, {
        children: [
          E('TWAP orders', `${cp}/concepts/order-types/twap-orders`),
          N('Build an oracle stop-loss order', 'build/advanced/programmatic-orders/stop-loss', {
            real: true,
            type: 'Guide',
            purpose: 'Encode and register an oracle stop-loss from a Safe, then relay the order and verify fills or removal.',
            sources: [`${cp}/concepts/order-types/programmatic-orders`, `${cp}/reference/contracts/periphery/composable-cow`],
          }),
          N('Write a custom conditional order', 'build/advanced/programmatic-orders/custom-conditional-order', {
            real: true,
            type: 'Guide',
            purpose: 'Build, test and register a ComposableCoW handler whose fixed terms and time window the Safe authorizes.',
            sources: [`${cp}/reference/contracts/periphery/composable-cow`],
          }),
          N('Relay and monitor conditional orders', 'build/advanced/programmatic-orders/relay-and-monitor', {
            real: true,
            type: 'Guide',
            purpose: 'Discover authorized rules, relay generated orders and reconcile Order Book acceptance with on-chain fills.',
            sources: [`${cp}/reference/contracts/periphery/composable-cow`],
          }),
          E('Milkman orders', `${cp}/concepts/order-types/milkman-orders`),
        ],
      }),
      E('Flash loans', `${cp}/concepts/flash-loans/Introduction`, {
        children: [
          E('How flash loans work', `${cp}/concepts/flash-loans/how-it-works`),
          E('Lender authorization', `${cp}/concepts/order-types/pay-debt-flash-loans`),
          E('Repay Aave debt with collateral', `${cp}/tutorials/cow-swap/flash-loans`, {
            note: 'Aave RepayCollateral construction, wallet authorization, recovery and fill verification. The fixture uses mocked transport and signing.',
          }),
          E('Make your lending protocol compatible', `${cp}/concepts/flash-loans/integrators`),
        ],
      }),
      E('Atomic bundles', `${cp}/concepts/order-types/wrappers`, {
        note: 'One name everywhere. Today the file says “wrappers” and the title says “Atomic Bundles”.',
        children: [
          E('Build a bundle contract', `${cp}/integrate/wrappers`, {
            note: 'Build and test a treasury balance check with the pinned CowWrapper base. Existing creator and solver fragments lead to the corresponding integration guides.',
          }),
          N('Use a bundle in an order', 'build/advanced/atomic-bundles/use-in-an-order', {
            real: true,
            type: 'Guide',
            purpose: 'Attach approved EVM wrappers to the exact appData you authorize and submit.',
            sources: [`${cp}/integrate/wrappers`],
          }),
        ],
      }),
      N('Cross-chain swaps', 'build/advanced/cross-chain-swaps', {
        real: true,
        type: 'Guide',
        purpose: 'Quote and post an ERC-20 sell with the Bridging SDK, then verify the Across deposit and destination delivery.',
        sources: [`${cp}/tutorials/cow-swap/swap-and-bridge`],
      }),
      E('Fast-path orders', `${cp}/concepts/order-types/fast-path-orders`),
    ]),
    G('Widget', [
      N('Embed the widget', `${cp}/integrate/widget`, {
        real: true, type: 'Quickstart',
        note: 'Authored pinned DOM/React Widget quickstart, with compile/browser checks and explicit runtime scope. No partner fee or host wallet in the default path.',
      }),
      N('Configure', `${cp}/tutorials/widget/widget`, {
        real: true, type: 'Guide',
        note: 'Authored configuration guide reconciled against published types and official source; exhaustive tables moved to Reference, fee policy linked canonically, legacy fragments retained.',
      }),
      N('Events and wallet provider', 'build/widget/events-and-wallet-provider', {
        real: true,
        type: 'Guide',
        purpose: 'How the widget talks to your page and to the user’s wallet.',
        covers: [
          'Listening to widget events',
          'Passing your own wallet provider',
          'Updating the widget after it has loaded',
        ],
        sources: [`${cp}/tutorials/widget/widget`],
      }),
      E('Safe App starter', `${cp}/tutorials/swap-in-safe-app/README`),
    ]),
    G('Ship', [
      N('Test and go live', 'build/ship/test-and-go-live', {
        real: true,
        type: 'Guide',
        purpose: 'How to test an integration safely, and what to check before launch.',
        covers: [
          'Testing on a testnet',
          'Testing against staging',
          'Small orders on mainnet',
          'Launch checklist',
        ],
      }),
      N('Troubleshooting and support', 'build/ship/troubleshooting', {
        real: true,
        type: 'Troubleshooting',
        purpose: 'Symptom, cause, fix. And where to ask when this page does not help.',
        covers: [
          'My order is open and nothing happens',
          'The quote request fails',
          'The order is rejected when I post it',
          'A smart-contract signature is rejected',
          'Where to get help',
        ],
        sources: [`${cp}/tutorials/building`],
      }),
    ]),
    G('More ways to integrate', [
      E('Deep links to CoW Swap', `${cp}/tutorials/cow-swap/custom-links`, {
        note: 'The zero-code integration. Filed today under the CoW Swap end-user tutorials.',
      }),
      E('Get your liquidity routed', `${cp}/tutorials/solvers/routes_integration`, {
        note: 'Filed today under the solver tutorials, although its reader is a DEX or liquidity source.',
      }),
      E('Pay per quote with x402', `${cp}/integrate/x402`, {
        children: [E('Recovery and withdrawals', `${cp}/integrate/x402-recovery`)],
      }),
      N('Query protocol data', 'build/more/protocol-data', {
        real: true,
        type: 'Guide',
        purpose: 'Choose the Order Book for order fills or an indexed EVM subgraph for protocol totals and volume.',
      }),
      E('Build with AI', 'llms'),
    ]),
    G('Reference', [
      R('Order Book API', `${cp}/reference/apis/orderbook`),
      R('Order statuses and settlement', 'reference/order-model/order-statuses'),
      R('Signing schemes', `${cp}/reference/core/signing-schemes`),
      R('appData schema', `${cp}/reference/core/intents/app-data`),
      R('Errors', 'reference/errors'),
      R('Supported tokens', `${cp}/reference/core/tokens`),
      R('Networks and deployments', 'reference/networks-and-deployments'),
      R('TypeScript SDK', `${cp}/reference/sdks/cow-sdk/README`),
    ]),
  ],

  // ───────────────────────────────────────────────────────────── Build, Solana track
  // Same skeleton as the EVM track. Orders on Solana are created on-chain, so the
  // pages differ; nothing is shared page by page, and nothing is interleaved.
  buildSolana: [
    S('solana'),
    G('Get started', [
      N('Build on Solana', 'build/solana/README', {
        real: true,
        type: 'Landing',
        purpose: 'Choose a Solana quickstart, find vault and program integration references, and follow an order through settlement.',
      }),
      N('Quickstart: SDK', 'build/solana/quickstart-sdk', {
        real: true,
        type: 'Quickstart',
        purpose: 'One settled trade on Solana with the Solana trading SDK.',
        covers: ['Approve', 'Get a quote', 'Create the order', 'Read back the result', 'Verify the SDK version and supported submission flow before writing this quickstart'],
        sources: [`${cp}/integrate/sdk`],
      }),
      N('Quickstart: API', 'build/solana/quickstart-api', {
        real: true,
        type: 'Quickstart',
        purpose: 'Quote, create and verify a Solana order using HTTP and Solana tools.',
        note: 'Authored raw-API quickstart with pinned v0.5 transaction construction, owner-funded RPC recovery and conditional sponsored Order Book submission. Construction is checked offline; live acceptance is pending.',
        sources: [`${cp}/integrate/solana`],
      }),
      N('Environments', 'build/solana/environments', {
        real: true,
        type: 'Concept',
        purpose: 'Choose a Solana deployment and check that your RPC, Order Book, program and saved orders match it.',
      }),
    ]),
    G('Core concepts', [
      N('The intent model', 'build/solana/concepts/intent-model', {
        real: true,
        type: 'Concept',
        purpose: 'Inspect the exact terms a Solana transaction authorizes and keep its intent, order address and metadata linked.',
      }),
      N('Sponsored and user-funded orders', 'build/solana/concepts/sponsored-orders', {
        real: true,
        type: 'Concept',
        purpose: 'Choose who pays for Solana order creation and recover an uncertain owner-funded or sponsored attempt.',
      }),
      N('Approvals and settlement buffers', 'build/solana/concepts/approvals', {
        real: true,
        type: 'Concept',
        purpose: 'Check the exact sell account, shared delegate allowance and buy-side settlement buffer before creating an order.',
      }),
      N('Quotes, fees and slippage', 'build/solana/concepts/quotes', {
        real: true,
        type: 'Concept',
        purpose: 'Display a Solana quote, explain its costs and verify the protected amounts in the built intent.',
      }),
    ]),
    G('Trading guides', [
      N('Place swap and limit orders', 'build/solana/guides/place-orders', {
        real: true,
        type: 'Guide',
        purpose: 'Choose quoted or caller-priced terms, build an unsigned Solana order and prepare its token accounts.',
      }),
      N('Trade from a Squads vault', 'build/solana/guides/trade-from-a-squads-vault', {
        real: true,
        type: 'Guide',
        purpose: 'Propose a CoW limit order for a Squads v4 vault, verify its instructions and track the order after execution.',
      }),
      N('Track an order: lifecycle and statuses', `${cp}/integrate/solana`, {
        real: true, type: 'Guide',
        note: 'Authored Solana lifecycle and tracking with UID/PDA/signature distinctions, indexing recovery and settlement verification. Legacy SDK and raw API fragments link to the respective quickstarts.',
      }),
      N('Cancel orders and reclaim rent', 'build/solana/guides/cancel', {
        real: true,
        type: 'Guide',
        purpose: 'Cancel one or several Solana orders, reconcile racing fills and recover order-account rent.',
      }),
    ]),
    G('Ship', [
      N('Test and go live', 'build/solana/test-and-go-live', {
        real: true,
        type: 'Guide',
        purpose: 'How to test safely when staging uses real tokens, and what to check before launch.',
        covers: ['Testing with small amounts on staging', 'Launch checklist'],
      }),
      N('Troubleshooting and support', 'build/solana/troubleshooting', {
        real: true,
        type: 'Guide',
        purpose: 'Recover a sponsored submission, diagnose missing Order Book indexing, and check why a Solana order remains open.',
        note: 'Authored Solana troubleshooting guide with read-only checks and submission decisions for three symptoms. Preserves the original page and fragment.',
        sources: [`${cp}/integrate/solana`],
      }),
    ]),
    G('Reference', [
      R('Order Book API (Solana)', 'reference/apis/orderbook-solana'),
      R('Solana trading SDK', 'reference/sdks/solana-trading'),
      R('Supported tokens', `${cp}/reference/core/tokens`),
      R('Errors', 'reference/errors'),
    ]),
  ],

  // ───────────────────────────────────────────────────────────── Solvers
  solvers: [
    G('Get started', [
    N('Overview', 'solvers/README', {
      real: true, type: 'Landing',
      purpose: 'Follow an EVM solver from a local engine test to the competition and on-chain settlement.',
      sources: [`${cp}/concepts/introduction/solvers`],
    }),
      E('Join the EVM solver competition', `${cp}/tutorials/solvers/onboard`, {
        note: 'Connect an engine to a driver and coordinate shadow, staging, network admission and payouts. The original FAQ fragments reach the dedicated answers.',
      }),
      E('Run a solver locally', `${cp}/tutorials/solvers/local_test`, {
        note: 'The six unpublished draft tutorials that sat next to it (create, test, deploy, evaluate, from shadow to prod, workshop) are deleted.',
      }),
    ]),
    G('How solving works', [
      E('The solving problem', `${cp}/reference/core/auctions/the-problem`),
      E('Fast-path flow', `${cp}/reference/core/auctions/fast-path`),
      E('Driver', `${cp}/tutorials/arbitrate/solver/driver`),
      E('Solver engine', `${cp}/tutorials/arbitrate/solver/solver-engine`),
    ]),
    G('Build and optimise', [
      E('Bidding strategy', `${cp}/tutorials/solvers/optimal-bidding`),
      E('Flash-loan orders', `${cp}/tutorials/solvers/flashloans_support`),
      N('Atomic-bundle orders', 'solvers/build/atomic-bundle-orders', {
        real: true, type: 'Guide',
        purpose: 'Carry required wrapper calls from auction orders into a solver solution and verify the encoded settlement.',
        sources: [`${cp}/integrate/wrappers`],
      }),
      E('Parallel settlement submission', `${cp}/tutorials/solvers/solver-7702-delegate`),
    ]),
    G('Competition', [
      E('Rules', `${cp}/reference/core/auctions/competition-rules`),
      E('Rewards', `${cp}/reference/core/auctions/rewards`),
      E('Accounting and payouts', `${cp}/reference/core/auctions/accounting`),
      E('EBBO violations', `${cp}/reference/core/auctions/ebbo-rules`),
      E('Bonding pools', `${cp}/reference/core/auctions/bonding-pools`),
    ]),
    G('Reference', [
      E('Driver API', `${cp}/reference/apis/driver`),
      E('Solver API', `${cp}/reference/apis/solver`),
      E('Auction instance and solution schema', `${cp}/reference/core/auctions/schema`),
      R('Smart contracts', `${cp}/reference/contracts/core/README`),
      R('Networks and deployments', 'reference/networks-and-deployments'),
    ]),
    G('Help', [
    N('FAQ', 'solvers/faq', {
      real: true, type: 'Troubleshooting',
      purpose: 'Find the next step for solver access, environment changes, settlement funding and reward reconciliation.',
      sources: [`${cp}/tutorials/solvers/onboard`],
    }),
    ]),
  ],

  // ───────────────────────────────────────────────────────────── Reference
  reference: [
    N('Overview', 'reference/README', { real: true, type: 'Landing' }),
    G('APIs', [
      E('Order Book API (EVM)', ORDER_BOOK_DOC_ID, {
        note: 'Static operation pages generated from the pinned EVM OpenAPI. Swagger is linked (api.cow.fi/docs), not embedded; each operation page deep-links to its Swagger entry.',
        children: orderBookOperations.map(({ id, title }) => N(title, id, { real: true, type: 'Reference' })),
      }),
      N('Order Book API (Solana)', SOLANA_ORDER_BOOK_DOC_ID, {
        real: true,
        type: 'Reference',
        purpose: 'Look up Solana Order Book operations, identifiers, request fields and response shapes.',
        children: solanaOrderBookOperations.map(({ id, title }) => N(title, id, { real: true, type: 'Reference' })),
      }),
    N('Errors', 'reference/errors', {
      real: true,
      type: 'Reference',
      purpose: 'Diagnose common EVM Order Book failures and recover a submission by UID.',
      covers: ['Quote errors', 'Order submission errors', 'Uncertain submissions', 'Tracking errors'],
    }),
    ]),
    G('SDKs', [
      E('TypeScript SDK', `${cp}/reference/sdks/cow-sdk/README`, {
        note: 'Choose EVM or Solana trading, then find the runnable quickstart and the authored lookup for each package. The overview keeps the original route and README fragments.',
        children: [
          N('Trading (EVM)', 'reference/sdks/trading', {
            real: true,
            type: 'Reference',
            purpose: 'Look up the core EVM Trading SDK 2.8.1 methods and distinguish unsigned review from posting and wallet actions.',
          }),
          N('Solana trading', 'reference/sdks/solana-trading', {
            real: true,
            type: 'Reference',
            purpose: 'Look up Solana Trading SDK 2.0.0 methods, return types and caller responsibilities.',
          }),
          N('Order book client', 'reference/sdks/order-book', {
            real: true,
            type: 'Reference',
            purpose: 'Look up OrderBookApi configuration, methods and wire differences between the pinned EVM and Solana releases.',
          }),
          N('Order signing', 'reference/sdks/order-signing', {
            real: true,
            type: 'Reference',
            purpose: 'Look up the pinned EVM signing, cancellation, hashing and encoding helpers and the contract-wallet boundary.',
          }),
          N('appData', 'reference/sdks/app-data', {
            real: true,
            type: 'Reference',
            purpose: 'Look up schema selection, validation and exact appData bytes and CID derivation in SDK 6.1.1.',
          }),
          N('Composable orders', 'reference/sdks/composable', {
            real: true, type: 'Reference',
            purpose: 'Encode single-rule registration, check multiplexer compatibility and read indexed TWAP history with Composable SDK 1.8.16.',
          }),
          N('Bridging', 'reference/sdks/bridging', {
            real: true,
            type: 'Reference',
            purpose: 'Look up provider selection, quote methods, timeout behavior and order tracking in Bridging SDK 4.5.3.',
          }),
          N('Flash loans', 'reference/sdks/flash-loans', {
            real: true,
            type: 'Reference',
            purpose: 'Look up Aave collateral swap methods, approval, hook and order terms in the pinned Flash Loans SDK.',
          }),
          N('CoW Shed', 'reference/sdks/cow-shed', {
            real: true, type: 'Reference',
            purpose: 'Derive a proxy, encode owner calls and review signature and submission boundaries with CoW Shed SDK 0.6.9.',
          }),
          N('Subgraph', 'reference/sdks/subgraph', {
            real: true,
            type: 'Reference',
            purpose: 'Look up endpoints, response shapes and custom queries for the deprecated EVM Subgraph SDK.',
          }),
          N('Adapters', 'reference/sdks/adapters', {
            real: true,
            type: 'Reference',
            purpose: 'Choose ethers v5, ethers v6 or viem and configure the EVM SDK provider, signer and shared adapter context.',
          }),
          N('Low-level packages', 'reference/sdks/low-level', {
            real: true,
            type: 'Reference',
            purpose: 'The bindings, configuration and shared types used by the higher-level packages.',
          }),
        ],
      }),
      N('Widget parameters', 'reference/sdks/widget-parameters', {
        real: true,
        type: 'Reference',
        purpose: 'Every widget parameter, its type and its default.',
        covers: ['The full parameter table', 'Event names and payloads'],
        sources: [`${cp}/tutorials/widget/widget`],
      }),
    ]),
    G('Order model', [
      N('Order schema and UID', 'reference/order-model/order-schema', {
        real: true,
        type: 'Reference',
        purpose: 'Look up the canonical EVM field order, domain, digest and UID byte layout and reproduce the offline vector.',
        sources: [`${cp}/reference/contracts/core/settlement`, `${cp}/reference/contracts/periphery/cow-uid-generator`],
      }),
      E('Signing schemes', `${cp}/reference/core/signing-schemes`),
      E('appData schema', `${cp}/reference/core/intents/app-data`, {
        note: 'Look up the document commitment, retrieval and the checked-in appData schema. Build guides cover each chain’s registration and authorization flow.',
      }),
      E('Hook parameters', `${cp}/reference/core/intents/hooks`),
      N('Order statuses', 'reference/order-model/order-statuses', {
        real: true,
        type: 'Reference',
        purpose: 'Interpret order lifecycle statuses, auction progress and settlement evidence.',
        covers: ['Order statuses', 'Auction progress types', 'Trade records and chain evidence'],
        sources: [`${cp}/tutorials/cow-explorer/order`, `${cp}/integrate/solana`],
      }),
    ]),
    G('Smart contracts', [
      G('Core', [
        E('Overview', `${cp}/reference/contracts/core/README`),
        E('GPv2Settlement', `${cp}/reference/contracts/core/settlement`),
        E('GPv2VaultRelayer', `${cp}/reference/contracts/core/vault-relayer`),
        E('GPv2AllowlistAuthentication', `${cp}/reference/contracts/core/allowlist`),
      ]),
      G('Periphery', [
        E('Overview', `${cp}/reference/contracts/periphery/README`),
        E('Eth-flow', `${cp}/reference/contracts/periphery/eth_flow`),
        E('HooksTrampoline', `${cp}/reference/contracts/periphery/hooks-trampoline`),
        E('ComposableCoW', `${cp}/reference/contracts/periphery/composable-cow`),
        E('CoWUidGenerator', `${cp}/reference/contracts/periphery/cow-uid-generator`),
        E('Flash loan router', `${cp}/reference/contracts/periphery/flashloans`),
        E('Atomic bundles', `${cp}/reference/contracts/periphery/wrapper`),
      ]),
      G('Programmatic order types', [
        E('TWAP', `${cp}/reference/contracts/programmatic/twap`),
      ]),
    ]),
    G('Networks and tokens', [
    N('Networks and deployments', 'reference/networks-and-deployments', {
      real: true,
      type: 'Reference',
      purpose: 'Look up API and Explorer routes and the deployment configuration for each environment.',
      covers: [
        'Networks, chain IDs and API base URLs for production and staging',
        'EVM contract configuration and the Sepolia test deployment',
        'Solana program addresses and CoW Explorer routes',
      ],
      sources: [`${cp}/reference/contracts/core/README`, `${cp}/reference/contracts/periphery/README`, `${cp}/integrate/api`],
    }),
    E('Supported tokens', `${cp}/reference/core/tokens`, {
      note: 'Linked from quoting, approvals and troubleshooting.',
    }),
    ]),
    G('Resources', [
    N('Changelog and migrations', 'reference/changelog', {
      real: true,
      type: 'Reference',
      purpose: 'Migrate EVM adapter setup and cancellation requests, and upgrade Solana token-program inputs against pinned releases.',
      sources: [`${cp}/reference/sdks/cow-sdk/README`],
    }),
    E('Glossary', `${cp}/reference/core/definitions`),
    ]),
  ],

  // ───────────────────────────────────────────────────────────── Governance
  governance: [
    G('CoW DAO', [
      E('Governance', 'governance/README'),
      E('Mission statement', 'governance/mission'),
      E('Token', 'governance/token'),
    ]),
    G('Process', [
      E('Governance process', 'governance/process/README'),
      E('CIP template', 'governance/process/template'),
      E('Snapshot (voting)', 'governance/snapshot'),
      E('Multisigs', 'governance/multisigs'),
    ]),
    G('Grants', [
      E('Overview', 'governance/grants/README'),
      E('How to apply', 'governance/grants/how-to-apply'),
      E('Grant types', 'governance/grants/grant-types'),
      E('Program structure', 'governance/grants/program-structure'),
    ]),
    G('Affiliate program', [
      E('Overview', `${cp}/affiliate-program/README`),
      E('FAQ', `${cp}/affiliate-program/faq`),
    ]),
  ],
}

export const tabLabels = {
  protocol: 'Protocol',
  build: 'Build',
  buildSolana: 'Build · Solana',
  solvers: 'Solvers',
  reference: 'Reference',
  governance: 'Governance',
}

// Existing pages that have no slot of their own in the new structure.
export const mergedAway = []

export const removed = []

// Pages that exist but sit outside the tabs on purpose.
export const outsideTabs = ['README', 'mevblocker/README']
