---
id: cow-uid-generator
sidebar_position: 4
description: "Look up how CoWUidGenerator computes the EIP-712 order digest for the production settlement."
---

# CoWUidGenerator

The helper uses the production settlement at `0x9008D19f58AAbD9eD0D60971565AA8510560ab41`. Both balance modes are fixed to `erc20`. For another settlement address, use its domain and the [order schema](/reference/order-model/order-schema). [Verified Ethereum contract](https://etherscan.io/address/0xe84DCd8587287B997F51299430A396AD03aAEC06#code)

## Architecture
This contract is a simple helper contract that:

- References the CoW Protocol settlement contract’s `domainSeparator`.
- Constructs a Gnosis Protocol v2 (CoW) order data struct on-chain.
- Determines whether the order is a sell or buy order based on `isSell`.
- Computes the EIP-712 hash that matches what the CoW Protocol uses to verify user signatures off-chain.

## Data types and storage

### `GPv2SettlementContract`
An interface for the [CoW Protocol settlement contract](../core/settlement.md).

```solidity
interface GPv2SettlementContract {
    function domainSeparator() external view returns (bytes32);
}
```

## Functions

### `getUid`
Constructs an order, determines if it is a sell or buy order, then computes the same EIP-712 hash used by CoW Protocol for verifying signatures. The function returns the EIP-712 digest and the ABI-encoded order. It emits no events.

:::tip

Note: The digest being returned is only the order digest, not the actual order uid. In order to get the order uid this must be concatenated with the address of the order owner and the timestamp until which the order is valid ([reference](../core/settlement.md#orderuid)).

:::

```solidity
getUid(
    address sellToken,
    address buyToken,
    address receiver,
    uint256 sellAmount,
    uint256 buyAmount,
    uint32 validTo,
    bytes32 appData,
    uint256 feeAmount,
    bool isSell,
    bool partiallyFillable)
public view returns (bytes32 hash,  bytes memory encoded)
```

| **Parameter** | **Description** |
| --- | --- |
| `sellToken` | The token address being sold if the order is a sell order, or the token that the user owes if the order is a buy order |
| `buyToken` | The token the user will receive if the order is a sell order, or the token the user wants to buy if if the order is a buy order |
| `receiver` | The address to receive the bought tokens |
| `sellAmount` | Signed sell amount in base units. Use a positive amount for a valid Order Book order. |
| `buyAmount` | Signed buy amount in base units. Use a positive amount for a valid Order Book order. |
| `validTo` | Timestamp after which the order expires |
| `appData` |  Digest of order metadata, supplied as `bytes32`. |
| `feeAmount` | Signed fee in sell-token base units. The helper hashes the supplied value. Use zero for new Order Book orders.  |
| `isSell` | Indicates whether the order is a buy or sell |
| `partiallyFillable` | Indicates whether the order is partially fillable or fill-or-kill |

<span id="indexing"></span>

<span id="off-chain"></span>
