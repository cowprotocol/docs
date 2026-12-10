# Protocol explanation: claim review, 2026-11-12

This records the authority used for the fifth content batch. It is a documentation source review, not an audit, deployment attestation or solver-policy change. No keys, signing, transaction/order broadcasts, example dependency changes or external preview refresh were involved.

## Exact revisions

Read-only GitHub API lookups resolved these official repository heads; files were fetched by their immutable commit, not by a moving branch name:

| Repository | Inspected commit | Use |
| --- | --- | --- |
| [cowprotocol/contracts](https://github.com/cowprotocol/contracts/tree/ea0c36591b6da73b9ba4e2e2107897080c7f9b68) | `ea0c36591b6da73b9ba4e2e2107897080c7f9b68` | EVM authorization, transfers, limits, fill accounting, allowlist and known issues. |
| [cowprotocol/services](https://github.com/cowprotocol/services/tree/4603c1e341dc423f118dd911a6ba66f3f7536256) | `4603c1e341dc423f118dd911a6ba66f3f7536256` | Actual winner selection, scoring, bid amounts, encoding, admission and sponsored creation. |
| [cowprotocol/solana-programs](https://github.com/cowprotocol/solana-programs/tree/2374764558959dedfdb5a34abafbe55e72dcb4a8) | `2374764558959dedfdb5a34abafbe55e72dcb4a8` | Owner-authenticated order creation and program settlement checks. |
| [cowprotocol/docs](https://github.com/cowprotocol/docs/tree/3fa74609ad3891f4257ad3a6dca0aeda9caf272d) | `3fa74609ad3891f4257ad3a6dca0aeda9caf272d` | Canonical competition, reward, mathematical and bonding specifications, cross-checked with code and accepted CIPs. |

The local contracts checkout was `acb95d9167abc97a87aea748be7dc06f1017396c`; the six relevant Solidity files were byte-identical to the freshly fetched `ea0c365…` files. The fresh revision is cited. The local Solana checkout was not treated as release authority. Existing completed integration examples and their SOURCES files remain the authority for their pinned package APIs/environment choices.

## Contract/program claim map

Paths below are relative to the exact repositories above.

| Claim | Primary files inspected | Result and documentation boundary |
| --- | --- | --- |
| What is authorized | contracts: `src/contracts/libraries/GPv2Order.sol`, `src/contracts/libraries/GPv2Trade.sol`, `src/contracts/mixins/GPv2Signing.sol` | All order fields enter the digest. Receiver zero means owner; EIP-712/EthSign, ERC-1271 and PreSign schemes differ. Domain uses chain ID at deployment and settlement address. No universal replay guarantee is claimed. |
| Limit, fee and expiry | contracts: `src/contracts/GPv2Settlement.sol`, `computeTradeExecutions`, `computeTradeExecution` | Checks `validTo >= block.timestamp` and signed amount/price relation. Sell-kind computes buy amount rounded up; buy-kind sell amount rounded down. The signed fee is added to sell debit, pro rata for partial fills. A quoted number is not enforced unless represented in the authorized conditions. |
| Full/partial fill and invalidation | same file: `filledAmount`, `invalidateOrder`, `freeFilledAmountStorage` | Sell-kind tracks traded sell quantity, buy-kind bought quantity. Positive fill-or-kill cannot be consumed twice; partial fills are cumulatively bounded. Owner invalidation stores a maximum fill marker. Storage may be freed only after expiry; historical zero does not prove no trade. |
| Spending permission | contracts: `src/contracts/GPv2VaultRelayer.sol`, settlement `executeInteractions` | Relayer is only callable by its immutable creator; interactions cannot target it. An ERC-20 allowance is separate from an order and does not escrow/reserve a balance. Claims are scoped to the correct spender and intended supported token behavior. |
| Allowlist and bonds | contracts: `src/contracts/GPv2AllowListAuthentication.sol`, settlement `onlySolver`; docs: `docs/cow-protocol/reference/core/auctions/bonding_pools.md` | Contract checks authorized solver membership. The manager/admin controls admission; bond sufficiency, winning rank and competition compliance are not established by that membership check. No fixed bond amount, current membership list or reimbursement promise is given. |
| Metadata/hook boundary | order hashing; settlement interaction arrays; docs: `competition_rules.md` | Core EVM contract binds the appData hash but does not interpret its JSON. Hook matching/order/attempt rules are competition policy; attempted hook execution is not necessarily a successful action. No assertion that arbitrary appData is enforced by core settlement. |
| Solana creation | solana-programs: `programs/settlement/src/processor/create_order.rs`, `utils/intent.rs`; `interface/src/data/intent.rs`, `order.rs` | Owner must be transaction signer and match intent owner; creates the UID-derived PDA, rejects existing creation and initializes fill state. Not an EVM message order POST. |
| Solana settlement | solana-programs: `processor/begin_settle.rs`, `finalize_settle.rs`, `utils/auth.rs`, `utils/settle.rs`, `cancel_order.rs` | Requires permitted solver, corresponding Begin/Finalize, valid order/PDA state, non-cancelled/non-expired order, correct destination/mints, local price ratio and cumulative fill policy. Checks and transfers are transaction-scoped. No source-to-deployed-bytecode comparison performed. |
| Sponsored acceptance | services: `crates/solana-orderbook/src/infra/api/routes/create_order/mod.rs` | Can reject when sponsoring disabled; validates a constrained partially signed transaction/template, accounts, appData and blockhash, then persists it and returns UID. This handler does not prove chain creation; sponsorship and later processing can fail. No live sponsorship probe or fallback is claimed. |

The contracts [README known issues](https://github.com/cowprotocol/contracts/blob/ea0c36591b6da73b9ba4e2e2107897080c7f9b68/README.md#known-issues) explicitly warns that zero sell/buy amounts can permit repeated fee collection. Services `crates/shared/src/order_validation.rs` rejects zero amounts. The new security explanation therefore qualifies fill guarantees to positive valid amounts and explicitly says never authorize zeros; API validation is not substituted for a contract check.

## Auction and policy claim map

The key code is [winner-selection/src/arbitrator.rs](https://github.com/cowprotocol/services/blob/4603c1e341dc423f118dd911a6ba66f3f7536256/crates/winner-selection/src/arbitrator.rs), with `auction.rs`, `solution.rs`, and `crates/autopilot/src/domain/competition/{mod.rs,bid.rs,winner_selection.rs}`.

- `score_by_token_pair` aggregates scores for a directed `(sell,buy)` pair, considering orders contributing to score. `compute_baseline_scores` takes the highest aggregate score among submitted single-direction solutions. A baseline can contain several orders.
- `partition_unfair_solutions` rejects multi-direction solutions with a below-baseline score on a represented direction when a baseline exists. It does not perform an independent best-standalone-price comparison for every user/order. Comments describing stronger fairness are not substituted for this implementation.
- `pick_winners` iterates score-sorted solutions and greedily accepts direction-disjoint candidates up to `max_winners`. This is bounded greedy selection, not a proof of a global combinatorial maximum. Native/wrapped token canonicalization and score-eligibility details remain in the low-level specification/code.
- `compute_order_score` adds surplus over the order’s limit and relevant protocol fees; buy-kind surplus is converted using the limit ratio, then buy-token native reference price. `crates/driver/src/domain/competition/solution/scoring.rs` and `trade.rs` distinguish final fee-adjusted user execution amounts from uniform/custom prices. The conceptual page links formulas rather than inventing a quote-difference score or fixed fees.
- `crates/driver/src/domain/competition/solution/encoding.rs` writes the uniform vector and custom trade prices with extra token entries. `GPv2Settlement` verifies individual order bounds, not token uniqueness or a global uniform price. The reference driver can impose stricter internal price-vector/merging constraints; those are not a universal contract guarantee.
- `crates/driver/src/domain/competition/solution/{mod.rs,settlement.rs}` covers solution construction, fee treatment, encoding and simulation. `crates/autopilot-svm/src/infra/competition.rs` uses the common selector vocabulary, but source reuse is not evidence of identical live chain configuration, scoring price quality or deployment revision.

Canonical specification files at docs commit `3fa7460…`: `docs/cow-protocol/reference/core/auctions/{competition_rules.md,the_problem.md,rewards.md,bonding_pools.md}`. They distinguish contract checks, off-chain protocol rules and governance/social-consensus enforcement. UDCP is same-direction/pair within a solution, with hook-cost exceptions; it is not uniform pricing across arbitrary pairs, solutions or a block. EBBO is defined baseline liquidity policy, not an all-venue best-price oracle in settlement. The full reward/cap/bond parameters stay in canonical solver pages.

Governance verification:

- [CIP-67 official forum topic 2967](https://forum.cow.fi/t/cip-67-moving-from-batch-auction-to-the-fair-combinatorial-auction/2967) is tagged `successful`. Its May 7 clarification removes uniform-price restrictions across token pairs and permits hook-cost exceptions. [Snapshot proposal](https://snapshot.box/#/s:cow.eth/proposal/0xf9ecb08c4738f04c4525373d6b78085d16635f86adacd1b8ea77b2c176c99d32) was closed with For/Against/Abstain scores approximately 48,750,903.53 / 4,024.14 / 5.73, fetched from the official Snapshot GraphQL endpoint.
- [CIP-11 Snapshot proposal](https://snapshot.box/#/s:cow.eth/proposal/0x16d8c681d52b24f1ccd854084e07a99fce6a7af1e25fd21ddae6534b411df870) was closed with For/Against/Abstain scores approximately 48,009,634.57 / 3,882.47 / 6,224.34. It is the accepted social-rule origin linked by the current official competition specification, not a claim that every original parameter remains unchanged.
- [Topic 3677, Update social consensus rules](https://forum.cow.fi/t/cip-draft-update-social-consensus-rules/3677), inspected on 2026-11-12, is still titled **CIP-Draft** and has no `successful` tag. It proposes removing EBBO/overbidding/local-token-conservation rules. This batch does not treat it as adopted or change policy. Consult current canonical policy at launch; source status can evolve.

## Risk and security-source scope

- MEV claims follow the actual exposure/constraint boundary: off-chain submission avoids broadcasting an ordinary user swap transaction; it does not conceal order flow from all services/solvers, guarantee private routing/inclusion, stop censorship or rule out value extraction within an authorized price range. Peer matching avoids AMM interaction on matched volume, not all on-chain execution. No external blog is used as technical authority.
- [Official contracts audit directory](https://github.com/cowprotocol/contracts/tree/ea0c36591b6da73b9ba4e2e2107897080c7f9b68/audits) was checked at the exact commit. We link the reports, without claiming new audit coverage or inferring deployment safety from them.
- [Official CoW Protocol bounty information](https://immunefi.com/bug-bounty/cowprotocol/information/) and [scope](https://immunefi.com/bug-bounty/cowprotocol/scope/) were checked read-only on 2026-11-12. No fixed reward, universal coverage or safety promise is added to docs; readers are directed to the current program terms.
- Existing core-contract known-issue documentation covers zero amounts, ERC-1271 wallet/appData hazards and cached-domain fork replay. It remains canonical; new security text links it rather than duplicating a vulnerability tutorial.

## Authorship and limits

Five completed slots: protocol introduction, Intents, auction mechanism, order lifecycle and Security. Focused corrections: MEV, price improvement, Solvers, CoWs, Protocol-vs-Swap, market-order slippage, settlement price-vector wording and homepage summary. Protocol-vs-Swap retains its URL and old section links as precise pointers to the single consolidated explanation. The Build chooser had no contradictory unconditional best-price/MEV claim and is unchanged.

The sell-order numbers are hypothetical: quote net 2,990 USDC; 0.5% tolerance; signed minimum 2,975.05; example net fill 3,000. Surplus over limit is 24.95 and improvement over quote is 10. The assumed separate fee field is zero while costs are included in the net return. This is explanatory arithmetic, not a live quote, fixed fee rule or replacement for the runnable example’s amount construction.

No claim is made that the inspected latest source heads equal every deployed binary/configuration. No on-chain write, live settlement, solver submission, private-relay experiment or new security audit was run. Existing pinned examples and their live-evidence limits remain unchanged.

## Validation results

- Root typecheck and all 8 generator tests passed. Regeneration was byte-stable. `git diff --check` passed.
- Brand and neutral Docusaurus builds passed directly against the saved SDK README, avoiding the known prebuild network dependency. Existing deprecation/LLM-description/update-check warnings did not block builds.
- Each built palette passed 28 saved legacy section anchors and 430 internal link/fragment target checks across the affected pages. All five primary slots are marked authored; the merged Protocol-vs-Swap pointer remains.
- Read-only local Chromium checks covered introduction, lifecycle and Security at 1280px and 360px in both palettes: 12 page/viewport combinations, no page errors or page overflow. After visual inspection, the flow was simplified to one column and the security table to two columns; the final mobile table has equal client/scroll width (320px), and the diagram remains 276px wide with readable labels. Both palettes were rebuilt and rechecked after those changes. Screenshots were inspected locally and remain outside the repository.
- SHA-256 comparison confirms all 68 existing integration example, check-script and CI files are byte-identical. No unchanged example suite was rerun and no prose-mirroring unit test was introduced.

## Editorial follow-up, 2026-11-12

Following the technical review, tightened the introduction, Intents, auction, lifecycle and directly related MEV/price-improvement/Solvers/Protocol-vs-Swap prose. Descriptions now lead with the mechanism and use Security as the canonical home for detailed execution, liquidity, privacy and incentive limitations. Essential local qualifications remain: quote versus signed minimum, fees, no guaranteed fill, direction-level references/greedy selection, policy versus contract checks, chain-specific creation, sponsored acceptance, cancellation and finality. Removed project/review labels from reader explanations; exact sources and this review methodology remain here, with a concise source/scope note on Security.

No mechanism, policy, examples, dependency, URL, heading/legacy anchor, prototype banner or review-tooling changes. Original source/provenance notes above remain intact.

Editorial validation: reviewed the diff against a snapshot of the existing uncommitted content. Only nine reader-facing prose files and these evidence notes changed. Frontmatter, headings, fenced examples/diagram and worked-example numeric values are unchanged. Brand and neutral builds passed directly against the saved SDK README; each passed 426 internal link target/fragment checks, all 28 original legacy anchors and all 29 current section anchors across the edited pages. `git diff --check` passed. All 68 integration example/check/CI files remain byte-identical; no unchanged suites or prose-mirroring tests were run. Existing previews at brand `127.0.0.1:3211` and neutral `127.0.0.1:3210` returned HTTP 200 and exact revised-build HTML for their roots and all nine edited pages, without restart, and remain running. No commit, deployment or external preview refresh.
