---
id: hooks-trampoline
sidebar_position: 2
description: "See how HooksTrampoline isolates user hooks from settlement and handles reverting calls."
---

# HooksTrampoline

A helper contract that may be used by solvers to securely execute user's [hooks](/cow-protocol/reference/core/intents/hooks) within the settlement transaction.

## Architecture

The main [settlement](../core/settlement.md) contract for CoW Protocol allows for custom [interactions](../core/settlement#interactions) to be executed before and after the settlement logic. This is primarily used by solvers to access on-chain liquidity for settling batch auctions, but it can also be made available to users to perform custom actions, hereafter referred to as *[hooks](/cow-protocol/reference/core/intents/hooks)*.

However, executing hooks from the settlement contract is not ideal for two reasons:

1. Hooks may be malicious and drain the protocol fees
2. Hooks may revert, causing the settlement contract to revert, disrupting the settlement process

Since solvers are responsible for any losses resulting from their settlement transactions, they execute hooks through an intermediary contract. The `HooksTrampoline` contract serves as a reference implementation that helps isolate the settlement contract and provide protection.

Therefore executing users' hooks can be visualized as follows:

```mermaid
sequenceDiagram
    actor Solver
    participant Settlement
    participant HooksTrampoline
    participant Hook
    Solver->>Settlement: settle
    activate Settlement
    Settlement->>HooksTrampoline: execute
    activate HooksTrampoline
    loop pre-hooks
        HooksTrampoline->>Hook: call
        activate Hook
        Hook->>HooksTrampoline: return/revert
        deactivate Hook
    end
    HooksTrampoline->>Settlement: return
    deactivate HooksTrampoline
    Settlement->>Settlement: swap
    Settlement->>HooksTrampoline: execute
    activate HooksTrampoline
    loop post-hooks
        HooksTrampoline->>Hook: call
        activate Hook
        Hook->>HooksTrampoline: return/revert
        deactivate Hook
    end
    HooksTrampoline->>Settlement: return
    deactivate HooksTrampoline
    Settlement->>Solver: return
    deactivate Settlement
```

### Guarantees and invariants

1. The trampoline contract is not upgradable
2. Hooks are only executed during the course of a settlement on CoW Protocol
3. The trampoline checks the available gas before each call and requests the specified gas limit. Call overhead can reduce the gas forwarded. A hook that fails can leave settlement successful. [Gas check and call](https://github.com/cowprotocol/hooks-trampoline/blob/102b876e02c47bb6e821470d146ca4648f6592f9/src/HooksTrampoline.sol#L39-L76)

:::warning
As a hook **developer**, you should:
* Beware of leaving any funds in the trampoline contract. These are accessible to anyone.
* Do **NOT** grant any permissions to the trampoline contract. These are accessible to anyone.

:::

:::warning
As a **solver**, you are responsible for:
* Executing the hook. Whether via the HooksTrampoline contract or any alternative mechanism
* Outcomes of that execution, including any violation of CoW Protocol rules (e.g., taking buffers from the settlement contract) attributable to the solver's execution.
:::

### Relying on the trampoline contract address

Solvers may use the `HooksTrampoline` contract to execute hooks, as it offers a pragmatic way to meet many of the security guarantees required of hook execution while still keeping the settlement submission logic relatively simple. However, the protocol does not mandate any specific implementation. In fact, solvers are not required to use an intermediary contract at all if they can ensure the security of their hooks by other means, they may do so and save gas.


:::warning
Do not design hooks that rely on the caller (`msg.sender`) being a specific `HooksTrampoline` contract:

1. **Not secure**: Such a check does not actually protect against third-party calls. Anyone can create an order that invokes your contract, and that call will still originate from a trampoline contract.
2. **Not reliable**: As noted above, the trampoline contract address can change at any time.
:::


## Data types and storage

### `Hook`

Hooks are passed to the trampoline contract as a `Hook` struct:

```solidity
struct Hook {
    address target;
    bytes callData;
    uint256 gasLimit;
}
```

| **Field** | **Description** |
| --- | --- |
| `target` | Address of the contract to call |
| `callData` | Data to pass to the contract |
| `gasLimit` | Maximum amount of gas to use for the call |

## Functions

### For settlement

#### `execute`

This function is called by the settlement contract during the course of settlement as an *interaction* to execute the user's hooks.

```solidity
function execute(Hook[] calldata hooks) external onlySettlement;
```

| **Parameter** | **Description** |
| --- | --- |
| `hooks` | Array of hooks to execute |

<span id="indexing"></span>

<span id="off-chain"></span>
