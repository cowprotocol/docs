---
description: "Add a partner fee to an EVM quote and reconcile what was charged after execution."
title: "Partner fees"
id: partner-fee
---

## Add a partner fee to an EVM quote

### Set the fee and recipient

Partner fees are subject to the [Integrator Terms](https://cow.fi/legal/integrator-terms).

For one volume fee, put `volumeBps` and `recipient` under `metadata.partnerFee` in the appData document. `50` means 50 basis points (0.5%). Verify that `recipient` is the intended payout address, a `0x`-prefixed 20-byte EVM address. For a Solana recipient in the Widget, see [Recipient on Solana](/cow-protocol/tutorials/widget#partner-fee-solana). The reconciliation and payment steps on this page cover EVM chains. The order's `receiver` is a separate field for the tokens bought by the trader.

```json
{
  "version": "1.16.0",
  "appCode": "example-integration",
  "metadata": {
    "partnerFee": {
      "volumeBps": 50,
      "recipient": "0x2222222222222222222222222222222222222222"
    }
  }
}
```

The appData v1.16.0 schema accepts a fee object or an array. Use whole JSON numbers from 1 to 9999 for its bps fields and omit `partnerFee` to request no partner fee. Other supported policies use `surplusBps` (improvement over the signed limit) or `priceImprovementBps` (improvement over the reference quote) and require `maxVolumeBps` and `recipient`. The server applies a configured volume cap, so schema validity alone gives no entitlement to a rate. New integrations should use `volumeBps`. The pinned server also parses legacy `bps` for volume. [appData v1.16.0 schema in SDK 6.1.1](https://cdn.jsdelivr.net/npm/@cowprotocol/sdk-app-data@6.1.1/schemas/v1.16.0.json) · [Server metadata parser](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/app-data/src/app_data.rs#L151-L209) · [Settlement policy caps](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/autopilot/src/domain/fee/mod.rs#L105-L197)

### Request, display and sign

With Trading SDK 2.8.1, pass the fee in your quote parameters. This example takes the normal [SDK quote inputs](/cow-protocol/integrate/sdk), including the trader's `owner`, and fixes slippage at 50 bps. `getQuoteOnly` sends the fee metadata with the quote and returns unsigned `orderToSign`, `amountsAndCosts` and `appDataInfo`. The SDK's quote calculation uses the first `volumeBps` entry it finds. Use the calculation below for a single volume fee. [Trading SDK 2.8.1](https://www.npmjs.com/package/@cowprotocol/sdk-trading/v/2.8.1)

```js
export function quoteWithPartnerFee(sdk, trade, recipient) {
  return sdk.getQuoteOnly({
    ...trade,
    slippageBps: 50,
    partnerFee: { volumeBps: 50, recipient },
  })
}
```

For HTTP, send the serialized appData string and its matching `appDataHash` with `POST /api/v1/quote`. Pass that document's `volumeBps` as `partnerFeeBps` to the [quote amount helper](/cow-protocol/concepts/how-it-works/how-intents-are-formed#display-estimates-and-protected-amounts). The response's `protocolFeeBps` is a separate input from the Order Book. Sign `amountsToSign` with `feeAmount: "0"` and the appData digest, then submit the same document. If the fee or recipient changes, request a new quote and review the rebuilt order. [Build and submit appData](/build/concepts/app-data) · [Quote request schema](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/orderbook/openapi.yml#L2050-L2072) · [Quote response schema](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/orderbook/openapi.yml#L2110-L2152)

The worked amounts use the [WETH-to-USDC quote fixtures](/cow-protocol/concepts/how-it-works/how-intents-are-formed#sell-order-response) with a 50 bps partner fee and 50 bps slippage. WETH has 18 decimals and USDC has six. The helper multiplies `beforeAllFees` on the variable side by the rate and truncates to whole base units. It deducts the fee from the buy amount for a sell, or adds it to the sell amount for a buy. Then it applies slippage to the estimate to calculate the signed limit. Display the partner fee as a breakdown of the estimate. [Order Book SDK 4.6.1](https://www.npmjs.com/package/@cowprotocol/sdk-order-book/v/4.6.1)

| Field | Fixed sell | Fixed buy |
| --- | --- | --- |
| Partner fee estimate (`costs.partnerFee.amount`) | 0.956688 USDC | 0.000522326595876299 WETH |
| Expected trade (`afterPartnerFees` for the variable side) | Spend 0.1 WETH to get 190.223311 USDC | Spend 0.105051108123315760 WETH to get 200 USDC |
| Signed full-fill terms (`amountsToSign`) | Spend 0.1 WETH and receive at least 189.272195 USDC | Spend at most 0.105576363663932338 WETH and receive 200 USDC |

### Reconcile fees after execution

1. **Confirm the fill.** Save the UID, chain, Order Book environment and signed appData. Query `GET /api/v2/trades?orderUid={uid}` on that Order Book and page through all fills. Match each UID, token pair and executed amounts to the `Trade` log at the reported log index in a confirmed settlement receipt. [Trades endpoint](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/orderbook/openapi.yml#L288-L344) · [Settlement evidence](/reference/order-model/order-statuses#settlement-evidence)
2. **Identify the executed fee.** For each entry in `executedProtocolFees`, record the policy, token and integer amount in that token’s base units. For standard auction orders, the pinned implementation appends partner policies after protocol policies. A public entry omits the origin and recipient. An empty list can mean records are unavailable. Keep the signed fee rate and recipient alongside the execution record. If attribution is ambiguous, request the order-level allocation from the payout operator. [Executed fee schema](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/orderbook/openapi.yml#L2441-L2475) · [Policy order](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/autopilot/src/domain/fee/mod.rs#L235-L258) · [Fee lookup](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/orderbook/src/database/trades.rs#L127-L161)
3. **Confirm payment to the partner.** A payout can cover many fills. Match the partner’s net accounting amount for the period to the transfer on the payment chain. [Partner Fee Payment Process](#partner-fee-payment-process)

Before launch, exercise quote, submission and settlement checks with your intended configuration. [Test and go live](/build/ship/test-and-go-live)

## Governance terms and examples

### Partner fee calculation

For a volume fee, execution determines the gross fee in the order’s surplus token (the buy token for a sell order and the sell token for a buy order). Use the recorded execution amount when reconciling a fill. The quote estimates that fee before settlement. [Execution fee calculation](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/autopilot/src/domain/settlement/trade/math.rs#L343-L395)

CIP-90 sets the default allocation at 75% for the partner and 25% for CoW DAO and permits negotiated splits. The pinned payout implementation reads the period’s gross partner amount in native-token units and applies the recorded service-fee share to compute the net partner amount. Confirm the applicable split and eligibility for your integration with the payout operator. [CIP-90 vote](https://snapshot.box/#/s:cow.eth/proposal/0xcac2bd8a536757364128a02a5a0aedaa35ed12e6638da36a3b283ffb3421ed7b) · [Accounting inputs](https://github.com/cowprotocol/solver-rewards/blob/b952ce475fe2191dc8bd1ff310aad268583408fb/src/fetch/payouts.py#L500-L518) · [Net transfer calculation](https://github.com/cowprotocol/solver-rewards/blob/b952ce475fe2191dc8bd1ff310aad268583408fb/src/fetch/payouts.py#L366-L385)

### Partner fee calculation examples

These Widget examples use one 100-bps volume fee, zero slippage, zero separate protocol fee and 18-decimal DAI. The pinned Widget accepts up to 100 bps. The SDK estimates the partner fee from the variable side of `beforeAllFees` and rounds down to whole token base units. The fills below are illustrative. [Widget fee cap](https://github.com/cowprotocol/cowswap/blob/d87fa6ad7445051a1c7d5e98b0130a5920c81306/apps/cowswap-frontend/src/modules/injectedWidget/consts.ts#L1) · [SDK fee arithmetic](https://github.com/cowprotocol/cow-sdk/blob/b8b9c8cf913d543f891cf34917d1fe31a814a1f4/packages/order-book/src/quoteAmountsAndCosts/getQuoteAmountsAfterPartnerFee.ts#L32-L54)

#### A user sells 1 ETH for DAI on your widget

The trader offers **1 ETH**. The quote allocates 0.005 ETH to network costs and quotes 3,500 DAI for the remaining 0.995 ETH. At that quoted rate, 1 ETH corresponds to about 3,517.588 DAI before fees. The estimated partner fee is **35.175879396984924623 DAI**. Subtracting it from 3,500 DAI gives a full-fill minimum of **3,464.824120603015075377 DAI**.

If the fill yields 3,525 DAI before the partner fee and the recorded fee is 35.25 DAI, the trader receives **3,489.75 DAI**, or **24.925879396984924623 DAI** above the minimum.

#### A user buys 1 ETH for DAI on your widget

The trader requests **1 ETH**. The quote prices it at 3,520 DAI before network costs. The estimated partner fee is **35.2 DAI** (1% of 3,520 DAI). Adding 30 DAI of network costs and the partner fee gives a full-fill maximum of **3,585.2 DAI**.

If execution costs 3,500 DAI plus 20 DAI of network costs and the recorded partner fee is 35.2 DAI, the trader spends **3,555.2 DAI**, or **30 DAI** below the maximum.

### Partner fee payment process

1. **Get the accounting row.** Ask your CoW Protocol payout contact for the *Partner Fees* export row for the network and weekly accounting period. Supply your signed fee recipient and `appCode`. The verifier’s partner query is private. Check `partner_recipient`, `app_code`, `partner_fee_part` (net amount in native-token units) and `cow_dao_partner_fee_part` (DAO share). To attribute a particular fill to an aggregate payout, include the UID and request its contribution to that row. [Period and network query](https://github.com/cowprotocol/solver-rewards/blob/b952ce475fe2191dc8bd1ff310aad268583408fb/src/verification/dune_fetch.py#L158-L164) · [Export field definitions](https://github.com/cowprotocol/solver-rewards/blob/b952ce475fe2191dc8bd1ff310aad268583408fb/src/verification/compare_output_files.py#L295-L318)
2. **Match the transfer.** Confirm the payment chain, payout Safe, recipient and asset for that period. The pinned writer pays in the chain’s native currency by default and uses its wrapped native token for configured recipients. Open the successful payout transaction and compare the recipient and amount with `partner_fee_part`, converting to the asset’s base units. For native currency, inspect the executed internal value transfer. For a wrapped token, match the token contract and its `Transfer` log from the payout Safe. Record the transaction hash and the matching call or log index, since a batch can pay the same address more than once. [Payment network configuration](https://github.com/cowprotocol/solver-rewards/blob/b952ce475fe2191dc8bd1ff310aad268583408fb/src/config.py#L354-L392) · [Asset selection](https://github.com/cowprotocol/solver-rewards/blob/b952ce475fe2191dc8bd1ff310aad268583408fb/src/fetch/payouts.py#L366-L385) · [Example Ethereum batch with WETH transfers](https://etherscan.io/tx/0x1376081274dbcfd590e2b24b208e41170ce6fc8b3a72b4225a9dc2c24e5f8787#eventlog)

**Small amounts.** At the cited revision, the writer includes native and wrapped-native transfers of at least **1,000,000 wei** on Ethereum and Arbitrum. The verifier separately uses **0.001 native units** to grade missing or unmatched transfers. For a missing payment, ask the operator which configuration and eligibility terms applied in that period and how the balance was treated. [Configured transfer minimum](https://github.com/cowprotocol/solver-rewards/blob/b952ce475fe2191dc8bd1ff310aad268583408fb/src/config.py#L354-L392) · [Writer’s filter](https://github.com/cowprotocol/solver-rewards/blob/b952ce475fe2191dc8bd1ff310aad268583408fb/src/fetch/transfer_file.py#L280-L290) · [Verifier thresholds](https://github.com/cowprotocol/solver-rewards/blob/b952ce475fe2191dc8bd1ff310aad268583408fb/src/verification/compare_output_files.py#L93-L105)

For example, Arbitrum payout Safe nonce 213 included a successful **225,290,849,339 wei** native transfer. The archived verifier lacked the partner accounting rows for that period. The batch confirms receipt of funds. Attributing a particular order’s fee still requires the accounting allocation. [Executed Arbitrum batch](https://api.safe.global/tx-service/arb1/api/v1/multisig-transactions/0xc842fd6efa89e875225facc062c0718b24c7ec540dcabb3aa24f5da23a3c8009/) · [Archived verification result](https://github.com/cowprotocol/solver-rewards/blob/b952ce475fe2191dc8bd1ff310aad268583408fb/tests/e2e/test_verification_2026_06_16_arbitrum.py#L3-L15)
