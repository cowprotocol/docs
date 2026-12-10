---
mdx:
  format: mdx
sidebar_position: 3
title_break_before: Authentication
description: "See how the authenticator manages the solver allowlist and look up its roles, functions and events."
---

# GPv2AllowListAuthentication

## Architecture

The allow-list authenticator contract determines which addresses are solvers. Before executing any operation which is access-restricted to a solver, the settlement contract queries this contract to determine if the caller is a solver.

The smart contract allows a manager to add or remove solvers with an on-chain transaction. The manager can be replaced in a transaction by the proxy owner or itself. Any of these actions emit the corresponding event.


### Guarantees and invariants

* Only the `manager` or the `owner` can change the `manager`
* Only the `manager` can add or remove solvers

:::note

As this contract is deployed with a proxy pattern, these guarantees are only valid for the current implementation of the contract. If the contract is upgraded, these guarantees may not hold.

Control of the manager can allow a new solver to access settlement buffers through interactions. Ordinary ERC-20 sell transfers through the Vault Relayer still require a valid order, and settlement blocks direct interactions with the relayer. Use the relayer as the spender for order approvals. [Allow-list implementation](https://github.com/cowprotocol/contracts/blob/ea0c36591b6da73b9ba4e2e2107897080c7f9b68/src/contracts/GPv2AllowListAuthentication.sol#L49-L108) · [Vault Relayer](/cow-protocol/reference/contracts/core/vault-relayer)

:::

## Data types and storage

### `manager`

The manager is the address that can add or remove solvers.

```solidity
address public manager;
```

### `solvers`

The `solvers` mapping stores whether an address is a solver.

```solidity
mapping(address => bool) private solvers;
```

:::tip

The `solvers` mapping is private, but it is exposed through the `isSolver` function.

:::

## Functions

### For `owner` or `manager`

#### `setManager`

Allows the `owner` or the `manager` to set a new manager.

```solidity
function setManager(address manager_) external onlyManagerOrOwner;
```

### For `manager`

#### `addSolver`

Allows the `manager` to add a solver.

```solidity
function addSolver(address solver) external onlyManager;
```

#### `removeSolver`

Allows the `manager` to remove a solver.

```solidity
function removeSolver(address solver) external onlyManager;
```

### For anyone

#### `isSolver`

A view function that returns whether an address is a solver.
This method is used by the settlement contract to ensure critical functions can only be invoked by accounts passing the allow-list authentication.

```solidity
function isSolver(
    address prospectiveSolver
) external view override returns (bool);
```

## Indexing

* `ManagerChanged` - when the manager is changed
* `SolverAdded` - when a solver is added
* `SolverRemoved` - when a solver is removed

<span id="off-chain"></span>
