---
sidebar_position: 1
description: "See how flash loans fund EVM trades temporarily and why repayment must happen in the same transaction."
title: "Flash loans"
---

The lender requires the principal and any applicable premium back before the transaction ends. If repayment fails, the loan and settlement revert together. This lets a trade release collateral and sell it to fund repayment. [Router and lender flow](./how-it-works.md)

## Key features

- **A single transaction.** The loan, settlement and repayment share a transaction when the solver selects the flash-loan path.
- **A compatible lender and adapter.** The pinned router has separate ERC-3156 and Aave borrower adapters. Check the lender, token availability, premium and deployment configuration for your route.
- **A hint for solvers.** Signed appData describes the requested loan. The solver chooses how to fund execution, and the order still needs to meet its signed terms and execution prerequisites.

Review the lender premium and settlement costs before setting the order's price limits. Slippage tolerance controls the order's price protection. [Pinned router and loan adapters](https://github.com/cowprotocol/flash-loan-router/blob/4be8576f0de6c5c693111348a80d7681b6f72bdc/README.md#L19-L58) · [Pinned nonbinding hint](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/app-data/src/app_data.rs#L58-L76)

## Getting started

Use [Lender integration](./integrators.md) for the appData shape and onboarding checks. The [Aave debt repayment recipe](/cow-protocol/tutorials/cow-swap/flash-loans) walks the adapter order from fixed terms through fill verification.
