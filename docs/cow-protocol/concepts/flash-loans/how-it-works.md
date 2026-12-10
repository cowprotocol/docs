---
sidebar_position: 3
description: "Follow a flash loan from an order hint through borrowing, settlement and repayment."
title: "How flash loans work"
---

## Borrow, settle and repay

1. **Before settlement.** The order's `metadata.flashloan` describes a proposed lender, adapter, receiver, token and amount. When enabled, the driver forwards this hint to solvers. At the pinned revision, solver-supplied loan instructions take precedence. If the solver omits the loan map, the driver can use hints from the fulfilled orders.
2. **Start the loan.** An authorized solver calls `FlashLoanRouter.flashLoanAndSettle`. The router calls the borrower adapter for the lender. The lender transfers the borrowed tokens to the adapter and calls its lender-specific callback. The router checks the returning adapter and callback data before continuing.
3. **Settle inside the callback.** The router invokes settlement after obtaining the selected loans. Settlement interactions can move the funds to where they are needed, execute the trade and arrange repayment. The hint's `receiver` is an intended recipient for the funds. The driver encodes the adapter as the router's borrower.
4. **Repay before returning.** Arrange for the lender to receive the principal and any premium. For pull-based repayment, the adapter needs the funds and must approve the lender to pull them. A repayment failure reverts the transaction.

A [pre-hook](/cow-protocol/concepts/order-types/cow-hooks) can repay a debt or withdraw collateral before the trade pulls the sell token. Hook target failure can be isolated. If a pre-hook result is necessary, make it a prerequisite of execution. Check the successful settlement and the lending position to verify the result.

Sources: [Pinned driver hint and fallback](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/driver/src/infra/solver/dto/solution.rs#L234-L249) · [Loan request encoding](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/driver/src/domain/competition/solution/encoding.rs#L263-L291) · [Router callback](https://github.com/cowprotocol/flash-loan-router/blob/4be8576f0de6c5c693111348a80d7681b6f72bdc/src/FlashLoanRouter.sol#L52-L127) · [Repayment roles](https://github.com/cowprotocol/flash-loan-router/blob/4be8576f0de6c5c693111348a80d7681b6f72bdc/README.md#L35-L48)

## Flash loans use cases

Use temporary funds to [repay debt with collateral](../order-types/pay-debt-flash-loans.md) or to replace one collateral asset with another. Check the borrowing and withdrawal constraints on the chosen lending position and verify the [lender integration](./integrators.md) before relying on the route.
