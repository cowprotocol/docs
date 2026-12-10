---
sidebar_position: 6
description: "Choose an authorization path for withdrawing collateral to repay debt with a flash loan."
title: "Lender authorization"
---

A flash loan can provide temporary liquidity to reduce or close a lending position using its collateral. The lender must receive the borrowed principal and applicable premium within the same transaction. The borrowed asset and the order receiver depend on how the integration moves funds through settlement.

## How to pay back a debt with collateral

The [Aave repayment recipe](/cow-protocol/tutorials/cow-swap/flash-loans) borrows the collateral underlying and uses a buy order to acquire the debt underlying. The position wallet authorizes an adapter instance that owns the order and receives the trade proceeds. The instance uses those proceeds to repay variable debt, then withdraws collateral to pay back the flash loan.

A different construction can borrow the debt asset up front, repay the position before the trade and sell released collateral to repay the flash loan. In either case, choose the receiver and amounts that the reviewed repayment path requires. The relevant accounts can include the position wallet, a borrower contract and a separate order receiver.

### Lender allows a third-party to initiate the transfer of collateral tokens

Use the lender's supported permissions to let the intended contract perform the action. For example, the Aave repay adapter pulls approved aTokens from the position wallet and withdraws their underlying. An EOA can own that position and authorize the adapter. Check the exact aToken spender and amount in the [Aave repayment recipe](/cow-protocol/tutorials/cow-swap/flash-loans#aave-withdraw-pre-hook).

### Lender does not allow a third-party to initiate the transfer of collateral tokens

If the lender requires the collateral owner as caller, use a position account that can authorize that action through the reviewed settlement flow, or choose another permission path the lender supports. The historical Safe example had the Safe own the position and execute the withdrawal. Its earlier deployment and authorization sequence are recorded in the [historical example](/cow-protocol/tutorials/cow-swap/flash-loans#historical-sepolia-example).
