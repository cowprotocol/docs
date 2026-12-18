---
mdx:
  format: mdx
sidebar_position: 1
description: "Look up how GPv2Settlement validates orders, executes trades and interactions, and records fills."
---

# GPv2Settlement

## Architecture

A settlement comprises of: 

- A list of traded tokens with their corresponding price in the batch
- A list of trades to execute
- A list of interactions

A solver monitors on-chain liquidity and on receiving batch-auction instances from the Protocol, it determines which orders can be matched, the clearing prices of the settlement, and what extra liquidity is necessary from the blockchain.

The calldata contains tokens and clearing prices, and each trade selects entries from those arrays. Repeated token entries and per-trade prices are possible. The contract checks each authorized order’s own limit; this representation does not enforce a single global price. [Uniform directional clearing policy](/cow-protocol/concepts/introduction/fair-combinatorial-auction#uniform-prices-which-scope) belongs to the solver competition, with its stated scope and exceptions.

If the transaction does not revert, each order will be executed during a settlement and the authorized receiver receives the buy amount for each executed trade.

### Guarantees and invariants

The parameters of the order are verified for validity:

- The owner authorizes the order under its declared signing scheme
- The order is not expired
- The cumulative fill does not exceed the authorized quantity (with a full positive-amount fill-or-kill order unavailable for another fill)
- The current prices are equal to or better than what is specified in the order

### Trades

Trades contain a description of the users' orders, a signature for verifying its validity, and the executed amount (for partially fillable orders).

The contract decodes the order parameters from the trade.

### Interactions

Interactions let solvers call external contracts. Settlement rejects calls targeting its Vault Relayer. [Settlement interaction check](https://github.com/cowprotocol/contracts/blob/ea0c36591b6da73b9ba4e2e2107897080c7f9b68/src/contracts/GPv2Settlement.sol#L446-L465) Normally, they are used to interact with other on-chain liquidity providers, for example, to make a swap call to Uniswap.

<details open>
  <summary>Protocol fee collection</summary>
  
  Applicable fees are reflected in the executed amounts. During weekly accounting the protocol charges solvers for those fees in the chain’s native token. Settlement may hold buffer balances between auctions. An individual trade does not require a separate transfer to the treasury. [Fee collection](/governance/fees#how-fees-are-charged) · [Solver accounting](/cow-protocol/reference/core/auctions/accounting)

</details>

:::tip

Solvers are **NOT** able to directly access _user_ funds through interactions. There are strict guarantees enforced by the settlement contract over movement of user funds.

:::

:::caution

Allowing interactions by solvers, creates the possibility of malicious solvers that can steal funds from the settlement contract. This is why the Protocol only allows interactions to be executed by allow-listed solvers, and requires that the solver post a bond to the Protocol before it can be allowed.

:::

## Data types and storage

### `GPv2Order.Data` struct

The `GPV2Order.Data` is the one of the most important data structures in the Protocol. It:

- defines the parameters of an order
- is the basis of which the order digest is determined using `EIP-712` and subsequently [signed](../../core/signing-schemes) by the user

In code, it is defined as:

```solidity
struct Data {
    IERC20 sellToken;
    IERC20 buyToken;
    address receiver;
    uint256 sellAmount;
    uint256 buyAmount;
    uint32 validTo;
    bytes32 appData;
    uint256 feeAmount;
    bytes32 kind;
    bool partiallyFillable;
    bytes32 sellTokenBalance;
    bytes32 buyTokenBalance;
}
```

| **Field** | **Description** |
|---|---|
| `sellToken` | `ERC-20` token sell |
| `buyToken` | ERC-20 token to buy, or the native-token payout marker for the deployment. |
| `receiver` | The address that will receive the proceeds of the trade. If this field is `address(0)` (i.e. the zero address `0x00...0`), then the user who signed the trade is going to receive the funds. |
| `sellAmount` | Sell amount in the sell token’s base units. |
| `buyAmount` | Buy amount in the buy token’s base units. |
| `validTo` | UNIX timestamp (in seconds) until which the order is valid |
| `appData` | The signed metadata digest. Settlement hashes the field during signature verification. |
| `feeAmount` | Signed fee in sell-token base units. New Order Book orders use zero. |
| `kind` | `buy` or `sell` |
| `partiallyFillable` | partially fillable (`true`) or fill-or-kill (`false`) |
| `sellTokenBalance` | From where the `sellToken` balance is withdrawn |
| `buyTokenBalance` | Where the `buyToken` is deposited |

<details open>
  <summary>Balance locations</summary>

  The `sellTokenBalance` and `buyTokenBalance` fields hold the `keccak256` hash of the balance location. The contract accepts `external` only on the sell side. The Order Book accepts `erc20` on both sides for new orders. [Order schema](/reference/order-model/order-schema)

  | **Value** | **Description** |
  |---|---|
  | `erc20` | User's `ERC-20` balance via approvals given to the GPv2VaultRelayer (default)|
  | `external` | User's `ERC-20` balance via approvals given to the Balancer vault |
  | `internal` | User's internal Balancer vault balance |

</details>

### `orderUid`

The `orderUid` is a unique identifier for an order. It is 56 bytes and defined as:

```
orderUid = orderDigest ‖ owner ‖ validTo
```

Where: 

- `orderDigest` is the `EIP-712` digest of the [`GPv2Order.Data` struct](#gpv2orderdata-struct) (32 bytes)
- `owner` is the address of the order owner (20 bytes)
- `validTo` is the timestamp until which the order is valid (4 bytes)
- `‖` is the concatenation operator

<span id="filledamounts" />

### `filledAmount`

The `filledAmount` mapping stores the amount of an order that has been filled. It is defined as:

```solidity
mapping(bytes => uint256) public filledAmount;
```

The key is the order UID. The value tracks executed sell-token units on a sell order and buy-token units on a buy order. On-chain invalidation sets the value to the maximum `uint256`. [Settlement accounting](https://github.com/cowprotocol/contracts/blob/ea0c36591b6da73b9ba4e2e2107897080c7f9b68/src/contracts/GPv2Settlement.sol#L349-L421)

:::caution

Do **NOT** rely on the `filledAmount` mapping to determine if an historical order has been filled. This is because the respective slot in the mapping may be freed by a solver after the order has expired to save gas.

:::

## Functions

This section will cover the main functions that are used by users and solvers.

### For users

#### `setPreSignature`

This function allows a user to pre-sign an order, which can be used if for some reason the user is unable to sign with `eth_sign`, `EIP-712`, or `ERC-1271`. This is most useful for smart contracts that have neither a private key, nor implement `ERC-1271`, but still want to use CoW Protocol.

```solidity
function setPreSignature(bytes calldata orderUid, bool signed) external;
```

#### `invalidateOrder`

This function allows a user to invalidate (cancel) an order:

```solidity
function invalidateOrder(bytes calldata orderUid) external;
```

### For solvers

#### `settle`

This function is permissioned and can only be called by solvers passing the allow-list authentication. It executes a settlement:

```solidity
function settle(
    IERC20[] calldata tokens,
    uint256[] calldata clearingPrices,
    GPv2Trade.Data[] calldata trades,
    GPv2Interaction.Data[][3] calldata interactions
) external nonReentrant onlySolver;
```

## Indexing

Events that are indexed are:

* `Trade` - on any trade
* `Interaction` - on any interaction
* `Settlement` - which solver executed the settlement
* `OrderInvalidated` - when an order is invalidated
* `PreSignature` - when pre-signing or revoking a pre-signed signature

## Off-chain

As this is the main contract of CoW Protocol, all the off-chain infrastructure is built around it. This includes:

- The Protocol
- Solvers
