---
id: twap
description: "Look up the ComposableCoW TWAP handler’s schedule fields, current order part and expiry calculation."
---

# TWAP

The ComposableCoW TWAP handler generates the sell order for the current part of a schedule. The wallet authorizes the schedule, a relay can post eligible parts, and settlement verifies each discrete order. This reference follows the implementation at `c0435953`. [TWAP handler](https://github.com/cowprotocol/composable-cow/blob/c0435953ac8312a606d66c91554f2bb4d22ec686/src/types/twap/TWAP.sol)

## Data structure

```solidity
struct Data {
    IERC20 sellToken;
    IERC20 buyToken;
    address receiver;
    uint256 partSellAmount;
    uint256 minPartLimit;
    uint256 t0;
    uint256 n;
    uint256 t;
    uint256 span;
    bytes32 appData;
}
```

| Field | Contract meaning |
| --- | --- |
| `sellToken`, `buyToken`, `receiver` | Two distinct nonzero token addresses. A zero receiver pays the order owner. |
| `partSellAmount`, `minPartLimit` | Exact sell amount and minimum buy amount for **one** part, in the respective token base units. Both are positive. The total scheduled sell amount is `n × partSellAmount`. Account for any integer remainder when splitting a total. |
| `t0` | Nonzero Unix start time in seconds, or zero to read `cabinet(owner, ctx)`. |
| `n`, `t` | `2 ≤ n ≤ uint32.max` parts. `t` is the time between starts in seconds, from 1 second through 365 days. |
| `span` | Eligible seconds from each part's start. Zero means the whole interval. Otherwise `1 ≤ span ≤ t`. |
| `appData` | Metadata digest copied to each part. Make the exact document available to the Order Book for nonzero digests. |

The generated order has sell kind, ERC-20 balance modes, `partiallyFillable: false` and a zero signed `feeAmount`. Fees can still affect execution economics. `minPartLimit` is the order's `buyAmount` in buy-token units. [Field validation and order generation](https://github.com/cowprotocol/composable-cow/blob/c0435953ac8312a606d66c91554f2bb4d22ec686/src/types/twap/libraries/TWAPOrder.sol#L31-L89) · [Receiver semantics](https://github.com/cowprotocol/contracts/blob/ea0c36591b6da73b9ba4e2e2107897080c7f9b68/src/contracts/libraries/GPv2Order.sol#L102-L125) · [Fees](/governance/fees)

### Select the current part and expiry

Let `start` be the resolved start time and `now` the current block timestamp. Within `start ≤ now < start + n × t`, compute the zero-based part index and its signed expiry with integer arithmetic.

```text
part       = floor((now - start) / t)
partStart  = start + part × t
window     = t if span == 0, otherwise span
validTo    = partStart + window - 1
```

The start must be below `uint32.max` and the generated expiry must fit `uint32`. A part is eligible through `validTo`, inclusive. In the gap after it, the handler reverts with `OrderNotValid("not within span")`. Before the schedule and at or after `start + n × t` it reverts with `"before twap start"` and `"after twap finish"`, respectively, in `OrderNotValid`. With a short span, the final eligible second comes before the schedule's outer end. A relay using short windows should distinguish that expected gap from terminal expiry. See the [worked example with a missed part](/cow-protocol/concepts/order-types/twap-orders#example-with-a-gap-and-a-missed-part). [Pinned TWAP math](https://github.com/cowprotocol/composable-cow/blob/c0435953ac8312a606d66c91554f2bb4d22ec686/src/types/twap/libraries/TWAPOrderMathLib.sol#L26-L103) · [Pinned handler gap check](https://github.com/cowprotocol/composable-cow/blob/c0435953ac8312a606d66c91554f2bb4d22ec686/src/types/twap/TWAP.sol#L52-L66)

## Methodology

1. Resolve the owner wallet, handler, ComposableCoW, settlement and Vault Relayer for the target deployment. Require matching settlement and ComposableCoW domain separators. For a Safe, [configure the fallback handler and read back the settlement-domain verifier](/build/advanced/programmatic-orders/custom-conditional-order#configure-the-safe). For the ERC-20 sell flow, verify that the Safe has the intended sell balance and allowance to the Vault Relayer. Registering the schedule does not transfer or reserve funds.
2. Encode `ConditionalOrderParams` with the deployed TWAP handler, a unique salt for the registration and `staticInput = abi.encode(TWAPOrder.Data)`. For a single order with a nonzero start, call `create(params, dispatch)` from the order owner. For `t0 = 0` and a start at registration, use `createWithContext(params, CurrentBlockTimestampFactory, '0x', dispatch)`. It stores that block's timestamp at `cabinet(owner, hash(params))`. An unpopulated slot reads as zero. For Merkle authorization, the context key is zero. Use `setRootWithContext` when the root needs a context start. [ComposableCoW context storage](https://github.com/cowprotocol/composable-cow/blob/c0435953ac8312a606d66c91554f2bb4d22ec686/src/ComposableCoW.sol#L84-L144) · [Block timestamp factory](https://github.com/cowprotocol/composable-cow/blob/c0435953ac8312a606d66c91554f2bb4d22ec686/src/value_factories/CurrentBlockTimestampFactory.sol#L6-L14)
3. Set `dispatch: true` for event-based discovery of a single rule. Confirm your relay covers the handler and deployment. If you omit the event, provide the parameters directly to your relay. For a single order, read `getTradeableOrderWithSignature(owner, params, '0x', [])` in an eligible window. The TWAP handler generates the current terms without relay-supplied price input. [Relay and monitor conditional orders](/build/advanced/programmatic-orders/relay-and-monitor)
4. Derive or save each part's UID from its signed order, settlement domain, owner and expiry. Repeated reads within one window keep the same UID. Different parts have different expiries and thus different UIDs. A creation receipt or returned order alone gives no fill evidence. Match the UID to trades and a confirmed settlement receipt. [Order schema and UID](/reference/order-model/order-schema) · [Track an order](/build/guides/track-an-order#find-executions-and-confirm-settlement)
5. To cancel a single schedule, have the owner call `remove(hash(params))` and confirm that authorization is cleared. For a Merkle registration, replace the root with one that excludes the rule. Reconcile any fills racing the cancellation. [ComposableCoW removal](/cow-protocol/reference/contracts/periphery/composable-cow#remove)
