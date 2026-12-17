---
sidebar_position: 4
description: "Adjust a solver or driver to read flash loan hints, encode router calls and account for gas."
title: "Flash-loan orders"
---

## Where to get information about an order’s flashloan?

An order can include `metadata.flashloan` in its [appData document](/cow-protocol/reference/core/intents/app-data). The reference driver can resolve this document by hash. With flash-loan hints enabled, the engine sees `orders[].appData` (the hash) and a separate `orders[].flashloanHint` when the metadata is available. [Engine order fields](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/solvers-dto/src/auction.rs) · [Driver lookup](/cow-protocol/tutorials/arbitrate/solver/driver#flash-loans)

The hint on this fulfilled Gnosis staging order requests 20 wxDAI. Its Order Book record and the registered appData document agree on the hash and these fields. [Order record](https://barn.api.cow.fi/xdai/api/v1/orders/0x413a7246f58441ad92ea19c09cef90d1b23a1e211e0963f3d39b7db48140533d669685c660c260d80b614f8d1a5ffd24c4e3b82668cd8760) · [AppData document](https://barn.api.cow.fi/xdai/api/v1/app_data/0xa8476d34ec1e22b818cf3d6289e30271a04a4e38a8a3a71f947b5881de06a852)

```json
{
  "flashloan": {
    "amount": "20000000000000000000",
    "liquidityProvider": "0xb50201558B00496A145fE76f7424749556E326D8",
    "protocolAdapter": "0x19167A179bcDDBecc2d655d059f20501E5323560",
    "receiver": "0x19167A179bcDDBecc2d655d059f20501E5323560",
    "token": "0xe91D153E0b41518A2Ce8Dd3D7944Fa863463a97d"
  }
}
```

The `amount` is the principal in the token’s smallest units. The `liquidityProvider` is the lender, the `protocolAdapter` connects that lender to the router, and the `receiver` is the intended recipient of the loan proceeds.

## Adjustments needed in the solver/driver

### Encoding the call to the flashloan router

First [look up the router and borrower adapter](/cow-protocol/reference/contracts/periphery/flashloans#find-the-router-and-borrower-adapter) for your chain and environment. Check the driver’s `flashloans-enabled` setting and any router override. Verify the proposed `protocolAdapter` against the lender integration and the selected router. The Gnosis staging hint above describes one order. Substituting a standard borrower can change how its hooks receive funds and repay the lender. [Driver feature flag](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/driver/src/infra/config/file/mod.rs#L77-L79) · [Loan field mapping](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/driver/src/domain/competition/solution/encoding.rs#L268-L282)

For the dedicated loan route, target the configured router’s `flashLoanAndSettle(loans, settlement)`. Each `Loan.Data` contains `amount`, `borrower` (the protocol adapter), `lender` (the liquidity provider) and `token`. The hint’s `receiver` is not a router ABI argument. The second argument contains the full calldata for the inner `settle` call. The pinned driver rejects a candidate that combines this dedicated route with settlement wrappers. [Router interface](/cow-protocol/reference/contracts/periphery/flashloans#flashloanandsettle) · [Driver encoding](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/driver/src/domain/competition/solution/encoding.rs)

### Estimating the gas costs

Estimate gas for the router call, including all callbacks, hooks and repayment. Gas for a direct settlement misses this work. Include the estimate in bid economics even when the reference driver handles encoding and simulation.

### Adjusting the order filtering logic

Many solvers implement some order filtering logic that, for example, discards orders with missing balances early so the matching engine does not have to process them. Orders may be placed if taking out a flashloan and executing the pre-hooks will lead to sufficient balance and allowance for the order. In Aave’s case, for example, the order will only pass the signature verification check if the pre-hook executed successfully. And that can only be executed if the `receiver` in the flashloan hint got enough tokens beforehand.

A zero starting balance can be valid if the loan and hooks supply the required assets. Keep the order as a candidate, then simulate the complete transaction before bidding. A state override can help estimate a route during search, but it cannot verify the lending or repayment calls it replaces.

### Handling bigger auction instances

The number of orders varies by network, block and filter configuration. Size the engine for the traffic observed in its target environment and respect the auction deadline.

## Details on Aave’s integration

The Aave integration supports these order types:

1. **Collateral swap**: User has a debt position and wants to change the collateral they use ([example](https://explorer.cow.fi/gc/orders/0x413a7246f58441ad92ea19c09cef90d1b23a1e211e0963f3d39b7db48140533d669685c660c260d80b614f8d1a5ffd24c4e3b82668cd8760)).

2. **Repay debt with collateral**: Use some of the collateral to repay the debt. Include any loan premium and trading costs when comparing repayment routes ([example](https://explorer.cow.fi/gc/orders/0xab8596fb7eae317bf15b1b4d57169f5e6714479e38661e0f06df7e7f12409915d20982aedc2074bd3b798cd6c02f6e03e51743cc68cdd580)).

3. **Debt swap**: User has a debt in a token and wants to swap for something else. Think about leverage, changing the debt to reduce interest for example ([example](https://explorer.cow.fi/gc/orders/0x6c100f2f6bb46ebf1c9f52660fdbe31079d4f982f56b524605358bd419af3a6237c390b08d5a3104b3efc1401e8d11e52624c75868d305a0)).

In the documented repayment flow, the factory is the borrower adapter. Its pre-hook prepares the position and its post-hook repays variable debt and withdraws collateral to cover the flash loan and premium. Check the actual order’s factory, instance, token amounts and hooks before selecting a loan. [Aave repayment walkthrough](/cow-protocol/tutorials/cow-swap/flash-loans#aave-repay-pre-hook)
