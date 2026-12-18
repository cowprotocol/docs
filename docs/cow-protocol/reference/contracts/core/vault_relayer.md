---
mdx:
  format: mdx
id: vault-relayer
sidebar_position: 2
description: "Look up the Vault Relayer’s allowance safeguards and how its three EVM balance mechanisms move funds."
---

# GPv2VaultRelayer

## Architecture

The `GPv2VaultRelayer` contract is an important component used to protect user funds from malicious solvers. As previously mentioned, the `GPv2Settlement` contract allows using arbitrary on-chain liquidity through interactions (such as performing a swap on [Balancer V2](https://balancer.fi), or performing a Paraswap trade). If `Vault` and `ERC-20` allowances were made directly to a `GPv2Settlement` contract, a malicious solver could drain user funds through the interaction mechanism. However, since these allowances are made to the `GPv2VaultRelayer` contract and interactions to the contract are strictly forbidden, malicious solvers have no direct access to user funds. The `GPv2Settlement` contract uses the `GPv2VaultRelayer` to withdraw user tokens only as part of the trade, which contains strong guarantees that the user's signed order parameters are respected.

The contract implements the three balance mechanisms below. For new orders the EVM Order Book accepts only `erc20` on both sides. [Balance modes and API validation](/cow-protocol/reference/core/intents#balance-modes)

1. [Fallback `ERC-20` Allowances](#fallback-erc-20-allowances)
2. [Balancer External Balances](#balancer-external-balances)
3. [Balancer Internal Balances](#balancer-internal-balances)

### Guarantees and invariants

* Only the creating settlement contract can call `transferFromAccounts` and `batchSwapWithFee`. In a batch settlement, `transferFromAccounts` directs the sell tokens to settlement. [Vault Relayer implementation](https://github.com/cowprotocol/contracts/blob/ea0c36591b6da73b9ba4e2e2107897080c7f9b68/src/contracts/GPv2VaultRelayer.sol)

### Fallback `ERC-20` allowances

The first mechanism of approving tokens for CoW protocol is to use direct `ERC-20` allowances to the `GPv2VaultRelayer`. This works like most other trading protocols, where for each token you want to sell, an allowance must first be approved for the `GPv2VaultRelayer` contract.

Orders with the `sellTokenBalance` flag set to `erc20` will withdraw using this process. The `buyTokenBalance` flag can also be set to `erc20` in order to receive trade proceeds directly in `ERC-20` amounts.

### Balancer external balances

The second mechanism that the `GPv2VaultRelayer` contract can use to withdraw user `ERC-20` tokens is through `Vault` external balances. This works by having an `ERC-20` allowance for the Balancer Vault, and a relayer approval for the `GPv2VaultRelayer` contract.

This allowance and approval combination allows the `GPv2VaultRelayer` contract to transfer `ERC-20` tokens through the `Vault`. Roughly speaking, the process works in the following way:

1. `GPv2VaultRelayer` request to the Balancer Vault an `ERC-20` transfer from the user account to the `GPv2Settlement` contract
2. The Balancer Vault verifies that the `GPv2VaultRelayer` contract is: <br />
   a. Authorized by Balancer governance to act as a relayer <br />
   b. The user has set an approval for that specific relayer
3. The Balancer Vault issues an `ERC-20` transfer from the user account to the `GPv2Settlement` contract using the Vault's existing `ERC-20` allowance

This system for withdrawing user funds has several advantages such as:

- It can reuse existing `Vault` `ERC-20` allowances and doesn't require new ones specific to the CoW Protocol.
- Upgrades to the CoW Protocol contract would only require a single relayer approval for all tokens instead of individual `ERC-20` approvals for each token being traded.
- The `GPv2VaultRelayer` approval can be revoked by a single transaction to the `Vault` instead of multiple transactions to each `ERC-20` token for which the user wants to remove the approval.

Orders with the `sellTokenBalance` flag set to `external` will withdraw using this process.

### Balancer internal balances

The third and final method is to use balances internal to the `Vault`. The Balancer V2 vault can accrue `ERC-20` token balances and keep track of them internally in order to allow extremely gas-efficient transfers and swaps. The CoW Protocol contracts can make use of this in order to decrease the gas cost of settling a user order on-chain. In order for this to work, the user must approve the `GPv2VaultRelayer` contract and have internal `Vault` balances available.

Internal balances can be withdrawn from the `Vault` at any time for their `ERC-20` equivalent amounts.

Orders with the `sellTokenBalance` flag set to `internal` will withdraw using this process. The `buyTokenBalance` flag can also be set to `internal` in order to receive trade proceeds in internal balances instead of `ERC-20` token balances.

<span id="data-types-and-storage"></span>

## Functions

### For the protocol

#### `transferFromAccounts`

This function is used for transferring `ERC-20` tokens from users to the `GPv2Settlement` contract in the course of settling a batch auction.

```solidity
function transferFromAccounts(
   GPv2Transfer.Data[] calldata transfers
) external onlyCreator {
   vault.transferFromAccounts(transfers, msg.sender);
}
```

#### `batchSwapWithFee`

This function is used in the course of settling a single trade on-chain. It is called by the `GPv2Settlement` contract and is used to perform a batch swap on the Balancer V2 vault. The function is defined as:

```solidity
function batchSwapWithFee(
   IVault.SwapKind kind,
   IVault.BatchSwapStep[] calldata swaps,
   IERC20[] memory tokens,
   IVault.FundManagement memory funds,
   int256[] memory limits,
   uint256 deadline,
   GPv2Transfer.Data calldata feeTransfer
) external onlyCreator returns (int256[] memory tokenDeltas)
```

<span id="indexing"></span>

<span id="off-chain"></span>
