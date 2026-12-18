---
sidebar_position: 2
description: "Describe a flash loan in EVM order appData, validate its hint and connect a lender adapter to the router."
title: "Make your lending protocol compatible"
---

Use `metadata.flashloan` in the EVM [appData document](/build/concepts/app-data). The pinned Order Book reads the following five fields. The hint is available to the solver when the route is enabled. The actual loan depends on the selected solution. Follow the [settlement flow](./how-it-works.md).

| Field | Value |
| --- | --- |
| `liquidityProvider` | Address of the lender, such as the intended pool. |
| `protocolAdapter` | Borrower adapter compatible with the lender and router. |
| `receiver` | Intended recipient of the borrowed tokens for this order. The adapter first receives the loan from the lender. |
| `token` | Address of the ERC-20 to borrow. |
| `amount` | Positive principal amount in base units, as a decimal string. |

Sources: [Pinned Order Book wire struct](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/app-data/src/app_data.rs#L58-L76) · [appData v1.16.0 schema](/cow-protocol/reference/core/intents/app-data#schema)

## Validate the hint offline

Validate the JSON shape locally. The example addresses are placeholders.

With Node.js 22 or later, install the versions used here.

```sh
npm install --save-exact @cowprotocol/sdk-app-data@6.1.1 ethers@6.15.0
```

```sh
node --input-type=module <<'JS'
import assert from 'node:assert/strict'
import { AppDataSdk } from '@cowprotocol/sdk-app-data'
import { keccak256, toUtf8Bytes } from 'ethers'

const document = {
  version: '1.16.0',
  appCode: 'loan-fixture',
  metadata: {
    flashloan: {
      liquidityProvider: '0x1111111111111111111111111111111111111111',
      protocolAdapter: '0x2222222222222222222222222222222222222222',
      receiver: '0x3333333333333333333333333333333333333333',
      token: '0x4444444444444444444444444444444444444444',
      amount: '1000000',
    },
  },
}
assert.equal((await new AppDataSdk().validateAppDataDoc(document)).success, true)
const fullAppData = JSON.stringify(document)
const appDataHash = keccak256(toUtf8Bytes(fullAppData))
console.log({ fullAppData, appDataHash })
JS
```

Keep the exact JSON string and digest together for [order review and submission](/build/concepts/app-data#keep-the-sign-and-submit-fields-straight). Schema validation checks the metadata shape. Test the lender, authorization and actual repayment with an end-to-end simulation before integration.

## How a lender protocol can be compatible with CoW Protocol

- **ERC-3156.** Use a compatible `ERC3156Borrower` bound to the selected router. Its `onFlashLoan` forwards the callback to the router and returns the required success value. Fund the adapter and arrange the lender's pull of principal plus its quoted `flashFee`.
- **Aave V3.** Use `AaveBorrower` with the intended pool. It enters through `flashLoan` and returns through `executeOperation`. Its interest-rate mode is zero, so the pool must be able to pull principal and the actual premium without opening debt.
- **Other lender interfaces.** Implement a compatible `Borrower` adapter with the lender's request, callback and repayment flow. The base gates loan initiation to its router and approval calls to its settlement. Verify the lender's own callback requirements.

Before enabling a new route, confirm with the deployment operator that the driver enables flash loans, the router is configured and authorized for the selected settlement, and the adapter points at that router. Check token liquidity, approvals, callbacks and the full repayment in simulation. The pinned Order Book has a separate lender allowlist for accepting a passing simulation when legacy checks fail. Confirm whether your lender is configured there if you depend on that behavior.

Sources: [Pinned ERC-3156 adapter](https://github.com/cowprotocol/flash-loan-router/blob/4be8576f0de6c5c693111348a80d7681b6f72bdc/src/ERC3156Borrower.sol#L13-L35) · [Pinned Aave adapter](https://github.com/cowprotocol/flash-loan-router/blob/4be8576f0de6c5c693111348a80d7681b6f72bdc/src/AaveBorrower.sol#L18-L54) · [Borrower base](https://github.com/cowprotocol/flash-loan-router/blob/4be8576f0de6c5c693111348a80d7681b6f72bdc/src/mixin/Borrower.sol#L20-L75) · [Driver enablement](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/driver/src/infra/solver/mod.rs#L537-L552) · [Router configuration check](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/driver/src/domain/competition/solution/encoding.rs#L263-L272) · [Lender validation exception](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/shared/src/order_validation.rs#L119-L127)
