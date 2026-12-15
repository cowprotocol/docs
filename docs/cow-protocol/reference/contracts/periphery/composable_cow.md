---
sidebar_position: 3
id: composable-cow
description: "Look up ComposableCoW’s conditional-order creation, signature verification, swap guards and watch-tower integration."
---

# ComposableCoW

ComposableCoW is a framework for smoothing the developer experience when building conditional orders on CoW Protocol. Conditional orders are a subset of [`ERC-1271`](../../core/signing_schemes.mdx#erc-1271) smart contract orders. It allows one to create conditional orders that:

1. Can be used to generate multiple discrete order (self-expressing)
2. Assess a proposed order against a set of conditions (self-validating)

The framework makes boilerplate code for conditional orders a thing of the past, and allows developers to focus on the business logic of their order. ComposableCoW handles:

1. Authorization (multiple owners, with multiple orders per owner)
2. Order relaying (watch-towers)

## Architecture

The following principles have been employed in the architectural design:

1. `O(1)` gas-efficiency for `n` conditional order creation / replacement / deletion
2. Conditional orders **SHOULD** behave the same as a discrete order for EOAs (self-custody of assets, i.e. "wrapper" contracts not required)
3. Conditional orders **SHOULD** be optimized towards _statelessness_ - pass required data via `calldata`
4. **MAY** enhance the [Safe](https://safe.global) user experience when paired with [`ExtensibleFallbackHandler`](https://hackmd.io/-nLuF3JIRyuS5w864_mbrg) 🐮🔒

By using Merkle Trees, the gas efficiency of `O(1)` is achieved for `n` conditional orders. This is achieved by storing the Merkle Tree root on-chain, and passing the Merkle Tree proof to the `ComposableCoW` contract. This allows for `O(1)` gas efficiency for adding / removing conditional orders.

For simplicity, single orders are also supported, however, this is **NOT** recommended for large `n` as the gas efficiency is `O(n)`.

### Execution context

As there are many nested contracts, it's important for a callee to know some context from the caller. To achieve this, ComposableCoW passes a `bytes32` variable `ctx` to the callee, such that:

```
ctx = merkle root of orders: bytes32(0)
      single order:          H(ConditionalOrderParams)
```

Having this context also allows for conditional orders / merkle roots to use this as a key in a mapping, to store conditional order-specific data.

#### Conditional order verification flow

The following flowchart illustrates the conditional order verification flow (assuming `safe`):

```mermaid
flowchart TD
    A[Extensible Fallback Handler: SignatureVerifierMuxer] -->|isValidSafeSignature| B[Check Authorization]  
    B -->|valid single order| S[SwapGuard:verify] 
    B -->|valid Merkle proof| S  
    B -->|invalid| I[Revert]  
    S -->|valid| V[IConditionalOrder:verify]  
    S -->|invalid| I  
    V -->|valid| T[Return ERC-1271 magic value]
    V -->|invalid| I  
```

#### Settlement execution path

CoW Protocol order settlement execution path (assuming `safe`):

```mermaid
flowchart TD
    A[GPv2Settlement] -->|call: isValidSignature| B[SafeProxy]
    B -->|delegatecall: isValidSignature| C[SafeSingleton : FallbackManager]
    C -->|call: isValidSignature| D[ExtensibleFallbackHandler : SignatureVerifierMuxer]
    D -->|call: isValidSafeSignature| E[ComposableCoW]
    E -->|call: verify| F[IConditionalOrder]
```

### Signature verification

ComposableCoW implements `ISafeSignatureVerifier`, which allows for delegated `ERC-1271` signature validation with an enhanced context:

```solidity
function isValidSafeSignature(
    Safe safe,
    address sender,
    bytes32 _hash,
    bytes32 domainSeparator,
    bytes32, // typeHash
    bytes calldata encodeData,
    bytes calldata payload
) external view override returns (bytes4 magic);
```

| **Parameter** | **Description** |
|---|---|
| `safe` | Contract that is delegating signing |
| `sender` | `msg.sender` that called `isValidSignature` on `safe` |
| `_hash` | Order digest |
| `domainSeparator` | See [`EIP-712`](https://eips.ethereum.org/EIPS/eip-712#definition-of-domainseparator) |
| `typeHash` | Not used |
| `encodeData` | ABI-encoded [`GPv2Order.Data`](../core/settlement.md#gpv2orderdata-struct) (per [`EIP-712`](https://eips.ethereum.org/EIPS/eip-712#definition-of-encodedata)) to be settled |
| `payload` | ABI-encoded [`PayloadStruct`](#payloadstruct) containing the Merkle proof, conditional order parameters, and off-chain input |

:::caution

The extensible fallback handler stores one verifier for each `(Safe, domainSeparator)` pair. Replacing the settlement domain’s verifier changes who validates **every matching signature request** for that Safe, including requests from other integrations. Existing conditional orders that depend on the previous verifier can stop validating. Review those dependencies before [changing the Safe configuration](/build/advanced/programmatic-orders/custom-conditional-order#configure-the-safe). [Verifier registration](https://github.com/cowdao-grants/extensible-fallback-handler/blob/11273c1f08eda18ed8ff49ec1d4abec5e451ff21/contracts/handler/extensible/SignatureVerifierMuxer.sol#L81-L95)

:::

The muxer delegates a `safeSignature` envelope when its domain has a verifier and the digest computed from its domain, type hash and encoded data matches the supplied hash. Other signature formats and domains without a verifier follow the Safe’s default validation path. ComposableCoW still checks the rule’s authorization, any swap guard and the conditional order handler. Removing a single rule leaves the domain verifier in place. [Muxer dispatch](https://github.com/cowdao-grants/extensible-fallback-handler/blob/11273c1f08eda18ed8ff49ec1d4abec5e451ff21/contracts/handler/extensible/SignatureVerifierMuxer.sol#L108-L145) · [Order verification](https://github.com/cowprotocol/composable-cow/blob/c0435953ac8312a606d66c91554f2bb4d22ec686/src/ComposableCoW.sol#L173-L208) · [Single-order removal](https://github.com/cowprotocol/composable-cow/blob/c0435953ac8312a606d66c91554f2bb4d22ec686/src/ComposableCoW.sol#L146-L153)

For a custom ERC-1271 owner, check how the account answers `supportsInterface` for `ISignatureVerifierMuxer`. The pinned `getTradeableOrderWithSignature` selects the signature format as follows.

| Owner’s response | Generator behavior |
| --- | --- |
| `true` | Returns the muxer’s `safeSignature` envelope. The owner must validate that envelope for the settlement domain. |
| `false` | Reverts with `InvalidFallbackHandler()`. |
| The interface call reverts | Returns ABI-encoded `(order, payload)`. The owner must decode it, bind the order digest to the settlement domain and forward validation, as in `ERC1271Forwarder`. |

During an eligible window, call the generator at a recorded block. Compute the UID using its returned terms, the owner and the verified settlement domain. The first 32 bytes of the UID are the digest. With an ethers v6 provider, check the returned signature at that same block in the settlement caller’s context before relying on the integration.

```js
import { Contract, dataSlice } from 'ethers'

const wallet = new Contract(owner, [
  'function isValidSignature(bytes32 digest,bytes signature) view returns (bytes4)',
], provider)
const magic = await wallet.isValidSignature(dataSlice(uid, 0, 32), signature, {
  from: settlementAddress, blockTag,
})
if (magic !== '0x1626ba7e') throw new Error('Owner rejected the generated order')
```

[Signature construction](https://github.com/cowprotocol/composable-cow/blob/c0435953ac8312a606d66c91554f2bb4d22ec686/src/ComposableCoW.sol#L251-L268) · [Pinned forwarder implementation](https://github.com/cowprotocol/composable-cow/blob/c0435953ac8312a606d66c91554f2bb4d22ec686/src/ERC1271Forwarder.sol#L30-L48) · [Generate the order and derive its UID](/build/advanced/programmatic-orders/relay-and-monitor#poll-and-submit-a-discrete-order)

### Discrete order verifiers

A conditional order that verifies a proposed discrete order against a set of conditions shall implement the `IConditionalOrder` interface.

```solidity
function verify(
    address owner,
    address sender,
    bytes32 _hash,
    bytes32 domainSeparator,
    bytes32 ctx,
    bytes calldata staticInput,
    bytes calldata offchainInput,
    GPv2Order.Data calldata order
) external view;
```

| **Parameter** | **Description** |
|---|---|
| `owner` | The owner of the conditional order |
| `sender` | `msg.sender` context calling `isValidSignature` |
| `_hash` | `EIP-712` order digest |
| `domainSeparator` | `EIP-712` domain separator |
| `ctx` | [Execution context](#execution-context) |
| `staticInput` | Conditional order type-specific data known at time of creation for **all** discrete orders |
| `offchainInput` | Conditional order type-specific data **NOT** known at time of creation for a **specific** discrete order (or zero-length bytes if not applicable) |
| `order` | The proposed discrete order's [`GPv2Order.Data`](../core/settlement.md#gpv2orderdata-struct) struct |

ComposableCoW authenticates the owner’s registration of `(handler, salt, staticInput)`. It decodes the proposed order separately, applies the owner’s swap guard if configured, and calls the handler’s `verify`. The handler must validate any relay-supplied `offchainInput` and enforce the authorized receiver, tokens, amounts, expiry and other trade terms. A direct implementation must reject a digest inconsistent with those terms. `BaseConditionalOrder.verify` does this by regenerating the order and comparing its full settlement-domain digest. [Authorization and handler call](https://github.com/cowprotocol/composable-cow/blob/c0435953ac8312a606d66c91554f2bb4d22ec686/src/ComposableCoW.sol#L182-L208) · [Base handler digest check](https://github.com/cowprotocol/composable-cow/blob/c0435953ac8312a606d66c91554f2bb4d22ec686/src/BaseConditionalOrder.sol#L24-L39)

### Discrete order generators

A conditional order that generates discrete orders shall implement the `IConditionalOrderGenerator` interface.

```solidity
function getTradeableOrder(
    address owner,
    address sender,
    bytes32 ctx,
    bytes calldata staticInput,
    bytes calldata offchainInput
) external view returns (GPv2Order.Data memory);
```

[`BaseConditionalOrder`](https://github.com/cowprotocol/composable-cow/blob/c0435953ac8312a606d66c91554f2bb4d22ec686/src/BaseConditionalOrder.sol) implements the shared generator and verification interface. Use [Write a custom conditional order](/build/advanced/programmatic-orders/custom-conditional-order) for a tested fixed-term example.

### Swap guards

A swap guard is a contract that implements the `ISwapGuard` interface, and if set by an `owner`, will be called by `ComposableCoW` prior to calling `verify` on the conditional order.

This allows for `owner`-wide restrictions on the conditional order, such as:

* [`receiver` lock](https://github.com/cowprotocol/composable-cow/blob/main/src/guards/ReceiverLock.sol) (i.e. `receiver` **MUST** be `owner`)
* Token whitelist

The `ISwapGuard` interface is as follows:

```solidity
function verify(
    GPv2Order.Data calldata order,
    bytes32 ctx,
    IConditionalOrder.ConditionalOrderParams calldata params,
    bytes calldata offchainInput
) external view returns (bool);
```

| **Parameter** | **Description** |
|---|---|
| `order` | Proposed discrete order |
| `ctx` | [Execution context](#execution-context) |
| `params` | [`ConditionalOrderParams`](#conditionalorderparams) |
| `offchainInput` | Conditional order type-specific data **NOT** known at time of creation for a **specific** discrete order (or zero-length bytes if not applicable) |

### Guarantees and invariants

An empty proof selects single-order authorization. The verifier computes `ruleHash = keccak256(abi.encode(params))` and checks `singleOrders[owner][ruleHash]`. A nonempty proof selects Merkle authorization. Its leaf is `keccak256(bytes.concat(ruleHash))`, and its root must match `roots[owner]`. Encode `params` as one Solidity struct. [Contract verifier](https://github.com/cowprotocol/composable-cow/blob/c0435953ac8312a606d66c91554f2bb4d22ec686/src/ComposableCoW.sol#L278-L312) · [SDK compatibility](/reference/sdks/composable#factory-and-multiplexer)

A handler controls which concrete orders a rule can generate and when they are valid. Settlement tracks each concrete order by UID. A partially fillable order can have several fills up to its authorized amount. [Settlement fill accounting](/cow-protocol/reference/contracts/core/settlement#filledamount)

## Data types and storage

### `ConditionalOrderParams`

A conditional order is defined by the following data:

```solidity
struct ConditionalOrderParams {
    IConditionalOrder handler;
    bytes32 salt;
    bytes staticInput;
}
```

| **Field** | **Description** |
|---|---|
| `handler` | The contract implementing the conditional order logic |
| `salt` | Allows for multiple conditional orders of the same type and data |
| `staticInput` | Data available to **ALL** *discrete* orders created by the conditional order |

:::note

ComposableCoW hashes these three fields as a single ABI tuple to check the owner’s authorization. The handler interprets the registered bytes. [Pinned tuple and verifier interface](https://github.com/cowprotocol/composable-cow/blob/c0435953ac8312a606d66c91554f2bb4d22ec686/src/interfaces/IConditionalOrder.sol#L31-L62)

:::

:::tip

When used with Merkle Trees and a cryptographically-secure random `salt`, the conditional order is effectively private (until a discrete order cut from this conditional order is broadcast to the CoW Protocol API).

:::

:::caution

* `H(ConditionalOrderParams)` **MUST** be unique
* Not setting `salt` to a cryptographically-secure random value **MAY** result in leaking information or hash collisions
* Single orders **MAY** leak order information on creation

:::

### `PayloadStruct`

This is the data passed to `ComposableCoW` via the `payload` parameter of `isValidSafeSignature`:

```solidity
struct PayloadStruct {
    bytes32[] proof;
    IConditionalOrder.ConditionalOrderParams params;
    bytes offchainInput;
}
```

| **Field** | **Description** |
|---|---|
| `proof` | Merkle Tree proof (if applicable, zero length otherwise) |
| `params` | [`ConditionalOrderParams`](#conditionalorderparams) |
| `offchainInput` | Off-chain input (if applicable, zero length otherwise) |

By setting `proof` to zero-length, this indicates to `ComposableCoW` that the order is a single order, and not part of a Merkle Tree.

### `Proof`

Some services pick up new conditional orders automatically from on-chain events.

The proof data can be emitted on-chain, but it can also be retrieved from other supported on-chain services.

The location field signals where this data can be retrieved. 

```solidity
struct Proof {
    uint256 location;
    bytes data;
}
```

:::note

The `Proof.location` is intentionally not made an `enum` to allow for future extensibility as other proof locations may be integrated.

:::

| **Field** | **Description** |
|---|---|
| `location` | An integer representing the location where to find the proofs |
| `data` | `location` implementation specific data for retrieving the proofs |

#### Locations

| **Name** | **`location`** | **`data`** |
|---|---|---|
| `PRIVATE` | `0` | `bytes("")` |
| `LOG` | `1` | `abi.encode(bytes[] order)` where `order = abi.encode(bytes32[] proof, ConditionalOrderParams params)` |
| `SWARM` | `2` | `abi.encode(bytes32 swarmCac)` |
| `WAKU` | `3` | `abi.encode(string protobufUri, string[] enrTreeOrMultiaddr, string contentTopic, bytes payload)` |
| `IPFS` | `5` | `abi.encode(bytes32 ipfsCid)` |

:::caution

These location values describe the proof format. Watch Tower v5.2.0 skips the location-`1` branch for an ABI-decoded `MerkleRootSet`: its ethers v5 decoder returns a `BigNumber` for the `uint256` location, and the strict comparison with the number `1` fails. For this version use single-order registration with `dispatch: true` and confirm relay coverage, or use a relay you have verified with an encoded Merkle event. [Pinned event ABI](https://github.com/cowprotocol/watch-tower/blob/d54c8688b36b32864ddb57924eb4f0b4c779f222/abi/ComposableCoW.json#L93-L111) · [Pinned event decoder](https://github.com/cowprotocol/watch-tower/blob/d54c8688b36b32864ddb57924eb4f0b4c779f222/src/domain/events/index.ts#L138-L182)

:::

**JSON schema for proofs**

It is expected that the proofs retrieved, excluding `PRIVATE` and `LOG` conform to a JSON schema:

```json
{
    "type": "object",
    "properties": {
        "proof": {
            "type": "array",
            "items": {
                "type": "string"
            }
        },
        "params": {
            "type": "object",
            "properties": {
                "handler": {
                    "type": "string"
                },
                "salt": {
                    "type": "string"
                },
                "staticInput": {
                    "type": "string"
                }
            },
            "required": [
                "handler",
                "salt",
                "staticInput"
            ]
        },
        "offchainInput": {
            "type": "string"
        },
        "description": {
            "type": "string"
        }
    },
    "required": [
        "proof",
        "params"
    ]
}
```

### `roots`

Using an `owner` as a key, the `roots` mapping stores the Merkle Tree root for the conditional orders of that `owner`.

```solidity
mapping(address => bytes32) public roots;
```

### `singleOrders`

Using `owner, ctx` as a key, the `singleOrders` mapping stores the single orders for the conditional orders of that `owner`.

```solidity
mapping(address => mapping(bytes32 => bool)) public singleOrders;
```

### `cabinet`

Using `owner, ctx` as a key, the `cabinet` mapping stores the conditional order-specific data for the conditional orders of that `owner`.

```solidity
mapping(address => mapping(bytes32 => bytes32)) public cabinet;
```

### `swapGuards`

Using `owner` as a key, the `swapGuards` mapping stores the swap guards for the conditional orders of that `owner`.

```solidity
mapping(address => ISwapGuard) public swapGuards;
```

## Functions

- Users can [set a root (`setRoot`, `setRootWithContext`)](#setroot--setrootwithcontext), [create an order (`create`, `createWithContext`)](#create--createwithcontext), [remove an order (`remove`)](#remove) or [set a swap guard (`setSwapGuard`)](#setswapguard).
- Watch-towers can [retrieve a tradeable order and signature (`getTradeableOrderWithSignature`)](#gettradeableorderwithsignature).

### For users

#### `setRoot` / `setRootWithContext`

A `safe` or `owner` calls the respective setter method to set the Merkle Tree root for their conditional orders:

```solidity
function setRoot(bytes32 root, Proof calldata proof) public;
function setRootWithContext(
    bytes32 root,
    Proof calldata proof,
    IValueFactory factory,
    bytes calldata data
) external;
```

| **Parameter** | **Description** |
|---|---|
| `root` | Merkle Tree root of conditional orders |
| `proof` | [`Proof`](#proof) |
| `factory` | An `IValueFactory` that will be used to populate the `ctx` storage slot (if applicable) |
| `data` | Data to be passed to the `factory` to populate the `ctx` storage slot (if applicable) |
  
When a new merkle root is set, emits `MerkleRootSet(address indexed owner, bytes32 root, Proof proof)`.

:::note

`ComposableCoW` will **NOT** verify the proof data passed in via the `proof` parameter for `setRoot`. It is the responsibility of the client and watch-tower to verify / validate this.

:::

#### `create` / `createWithContext`

The `owner` calls the respective setter method to create a conditional order:

```solidity
function create(
    IConditionalOrder.ConditionalOrderParams calldata params,
    bool dispatch
) public;
function createWithContext(
    IConditionalOrder.ConditionalOrderParams calldata params,
    IValueFactory factory,
    bytes calldata data,
    bool dispatch
) external;
```

| **Parameter** | **Description** |
|---|---|
| `params` | [`ConditionalOrderParams`](#conditionalorderparams) |
| `factory` | An `IValueFactory` that will be used to populate the `ctx` storage slot (if applicable) |
| `data` | Data to be passed to the `factory` to populate the `ctx` storage slot (if applicable) |
| `dispatch` | If `true`, broadcast the `ConditionalOrderCreated` event |

#### `remove`

The `owner` calls the `remove(bytes32 singleOrderHash)` method to remove a conditional order:

```solidity
function remove(bytes32 singleOrderHash) external;
```

| **Parameter** | **Description** |
|---|---|
| `singleOrderHash` | `H(ConditionalOrderParams)` |

#### `setSwapGuard`

The `owner` calls the `setSwapGuard(ISwapGuard guard)` method to set a swap guard for a conditional order:

```solidity
function setSwapGuard(ISwapGuard swapGuard) external;
```

| **Parameter** | **Description** |
|---|---|
| `swapGuard` | The swap guard contract |

### For watch-towers

#### `getTradeableOrderWithSignature`

A watch-tower calls the `getTradeableOrderWithSignature` method to get a discrete order that is tradeable on CoW Protocol:

```solidity
function getTradeableOrderWithSignature(
    address owner,
    IConditionalOrder.ConditionalOrderParams calldata params,
    bytes calldata offchainInput,
    bytes32[] calldata proof
) external view returns (GPv2Order.Data memory order, bytes memory signature);
```

The function authenticates the owner’s rule, checks the generator interface, calls the handler and applies the swap guard. It then constructs the signature for the [owner’s validation path](#signature-verification). Submit the returned bytes with the generated terms. [Pinned generator and signature construction](https://github.com/cowprotocol/composable-cow/blob/c0435953ac8312a606d66c91554f2bb4d22ec686/src/ComposableCoW.sol#L222-L268)

## Indexing

* `ConditionalOrderCreated(address indexed owner, ConditionalOrderParams params)`
* `MerkleRootSet(address indexed owner, bytes32 root, Proof proof)`

### Custom error codes

* `ProofNotAuthed()` - the proof is not authorized (merkle root incorrect)
* `SingleOrderNotAuthed()` - the single order is not authorized
* `SwapGuardRestricted()` - the swap guard did not pass verification
* `InvalidHandler()` - the handler is not a valid conditional order
* `InvalidFallbackHandler()` - the owner returned `false` for the signature muxer interface
* `InterfaceNotSupported()` - the handler does not support the `IConditionalOrderGenerator` interface

:::tip Keep your orders watched

A conditional order developer **SHOULD** use these error codes to ensure that the conditional order is well-formed and not garbage collected / rate limited by a watch-tower.

:::

* `OrderNotValid(string)` - the `staticInput` parameters are not valid for the conditional order
* `PollTryNextBlock(string)` - signal to a watch-tower that polling should be attempted again
* `PollTryAtBlock(uint256 blockNumber, string)` - signal to a watch-tower that polling should be attempted again at a specific block number
* `PollTryAtEpoch(uint256 timestamp, string)` - signal to a watch-tower that polling should be attempted again at a specific epoch (unix timestamp)
* `PollNever(string)` - signal to a watch-tower that the conditional order should not be polled again (delete)

## Off-chain

### Watch-tower

As these orders are not automatically indexed by the CoW Protocol, there needs to be some method of relaying them to the Order Book API for inclusion in a batch. 

This is the responsibility of a [watch-tower](https://github.com/cowprotocol/watch-tower). CoW runs a watch-tower that filters events and relays covered discrete orders to the Order Book API. For coverage, polling and recovery, use [Relay and monitor conditional orders](/build/advanced/programmatic-orders/relay-and-monitor).

There is also a [DAppNode package for running a watch-tower](https://github.com/cowprotocol/dappnodepackage-cow-watch-tower).
