---
sidebar_position: 5
id: flashloans
title: Flash loan router
description: "Look up how the flash loan router and borrower interfaces request loans and execute settlement."
---

# Flash loan router

Flash loans are handled through contracts implementing the following two interfaces: `IBorrower` and `IFlashLoanRouter`.

## Find the router and borrower adapter

Start with the driver’s chain ID and [settlement for the selected environment](/reference/networks-and-deployments#evm-settlement-and-vault-relayer). The reference driver uses the `[contracts]` override `flashloan-router` when set. Otherwise it looks up the router by chain ID. It resolves the settlement independently. [Driver configuration](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/driver/src/infra/config/file/mod.rs#L530-L547) · [Address selection](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/driver/src/infra/blockchain/contracts.rs#L48-L98)

Download the [pinned deployment manifest](https://raw.githubusercontent.com/cowprotocol/flash-loan-router/4be8576f0de6c5c693111348a80d7681b6f72bdc/networks.json) as `networks.json`. This read-only lookup returns the published router and ERC-3156 adapter records for Ethereum (chain ID `1`), including deployment transaction hashes. Change `chain` to your decimal chain ID and use `AaveBorrower` for the standard Aave adapter.

```sh
jq -e --arg chain '1' --arg adapter 'ERC3156Borrower' '
  {router: .FlashLoanRouter[$chain], adapter: .[$adapter][$chain]}
  | select(.router.address and .adapter.address)
' networks.json
```

The manifest is keyed by chain, without a staging or production selector. For example, [Sepolia has two settlements](/reference/networks-and-deployments#sepolia-test-deployment). A chain match alone cannot establish that the router works with staging. For a custom deployment or a missing record, obtain the verified deployment details from the operator.

Before using the route, check the deployed code and read these values on the target chain. Stop if any binding or authorization is missing or differs from the intended deployment.

1. The router’s `settlementContract()` must equal the selected settlement. Its `settlementAuthentication()` must equal that settlement’s `authenticator()`. Check that the authenticator’s `isSolver(address)` returns `true` for both callers. The solver calls the router, and the router calls `settle`. [Router checks](https://github.com/cowprotocol/flash-loan-router/blob/4be8576f0de6c5c693111348a80d7681b6f72bdc/src/FlashLoanRouter.sol#L51-L75) · [Router call to settlement](https://github.com/cowprotocol/flash-loan-router/blob/4be8576f0de6c5c693111348a80d7681b6f72bdc/src/FlashLoanRouter.sol#L120-L126) · [Settlement authorization](https://github.com/cowprotocol/contracts/blob/ea0c36591b6da73b9ba4e2e2107897080c7f9b68/src/contracts/GPv2Settlement.sol#L85-L126)
2. Read `router()` and `settlementContract()` on the **actual borrower adapter**. Both must match the selected contracts. A protocol-specific adapter can differ from the standard borrowers in the manifest. [Borrower bindings](https://github.com/cowprotocol/flash-loan-router/blob/4be8576f0de6c5c693111348a80d7681b6f72bdc/src/mixin/Borrower.sol#L20-L43)

### Staging on Base and Robinhood Chain

| Contract | Address on both chains |
| --- | --- |
| FlashLoanRouter | `0x78FEb0D033FEE26a944cCf031C2489D2a9d25f69` |
| AaveBorrower | `0x5090AD0936d3CC85658172dcBd170c920A28bCd1` |
| ERC3156Borrower | `0x05CA1638c3ba0416E0DB2C70286c3dcdfa692836` |

On Robinhood Chain, `isSolver(router)` returned `false` at block 144115830. Check authorization before use.

## `IFlashLoanRouter` contract

The router requests the loans through the specified borrowers, then calls settlement. An authorized solver starts this flow and the router itself must also be an authorized solver on the target settlement. [Router implementation](https://github.com/cowprotocol/flash-loan-router/blob/4be8576f0de6c5c693111348a80d7681b6f72bdc/src/FlashLoanRouter.sol#L51-L103)

### Data types and storage

```solidity
interface IFlashLoanRouter {
    function flashLoanAndSettle(Loan.Data[] calldata loans, bytes calldata settlement) external;
    function borrowerCallBack(bytes calldata encodedLoansWithSettlement) external;
    function settlementContract() external view returns (ICowSettlement);
    function settlementAuthentication() external view returns (ICowAuthentication);
}
```

### Functions

#### `flashLoanAndSettle`

Request all flash loan specified in the input and, after that, executes the specified settlement.

```solidity
flashLoanAndSettle(Loan.Data[] calldata loans, bytes calldata settlement) external;
```

| **Parameter** | **Description**                                                                                                               |
|---------------|-------------------------------------------------------------------------------------------------------------------------------|
| `loans`       | The list of flash loans to be requested before the settlement is executed. The loans will be requested in the specified order |
| `settlement`  | The ABI-encoded bytes for a call to `settle()` (as in `abi.encodeCall`)                                                       |

#### `borrowerCallBack`

The pending borrower calls back the router after receiving the loan proceeds. Pass through the bytes from the router unchanged.

```solidity
borrowerCallBack(bytes calldata encodedLoansWithSettlement) external;
```

| **Parameter**                | **Description**                                                             |
|------------------------------|-----------------------------------------------------------------------------|
| `encodedLoansWithSettlement` | The data the borrower received when it was called, without any modification |

#### `settlementContract`

The settlement contract supported by this router. This is the contract that will be called when the settlement is executed.

```solidity
settlementContract() external view returns (ICowSettlement);
```

#### `settlementAuthentication`

The settlement authenticator contract for CoW Protocol. This contract determines whether CoW protocol considers an address an eligible solver.

```solidity
settlementAuthentication() external view returns (ICowAuthentication);
```

## `IBorrower` contract

IBorrower is an abstraction around specific flash-loan providers. Each provider has slightly different syntax for the loan request, as well as for the function that is called back. The borrower contract abstracts this away for the router.

### Data types and storage

```solidity
interface IBorrower {
    function flashLoanAndCallBack(
        address lender,
        IERC20 token,
        uint256 amount,
        bytes calldata callBackData
    ) external;
    function approve(IERC20 token, address target, uint256 amount) external;
    function settlementContract() external view returns (ICowSettlement);
    function router() external view returns (IFlashLoanRouter);
}
```

### Functions

#### `flashLoanAndCallBack`

Requests a flash loan with the specified parameters from the lender and, once the funds have been received, call back the router while passing through the specified custom data. The flash-loan repayment is expected to take place during the final settlement in the router.

```solidity
flashLoanAndCallBack(
    address lender,
    IERC20 token,
    uint256 amount,
    bytes calldata callBackData
) external;
```

| **Parameter**  | **Description**                                                         |
|----------------|-------------------------------------------------------------------------|
| `lender`       | The address of the flash-loan lender from which to borrow               |
| `token`        | The token that is requested in the flash loan                           |
| `amount`       | The amount of funds requested from the lender                           |
| `callBackData` | The data to send back when calling the router once the loan is received |

#### `approve`

Approves the target to spend up to the specified amount from the borrower. The reference borrower only accepts this call from its settlement contract. [Borrower implementation](https://github.com/cowprotocol/flash-loan-router/blob/4be8576f0de6c5c693111348a80d7681b6f72bdc/src/mixin/Borrower.sol#L24-L58)

```solidity
approve(IERC20 token, address target, uint256 amount) external;
```

| **Parameter** | **Description**                                     |
|---------------|-----------------------------------------------------|
| `token`       | The token to approve for transferring               |
| `target`      | The address that will be allowed to spend the token |
| `amount`      | The amount of tokens to set as the allowance        |

#### `settlementContract`

The settlement contract supported by this contract.

```solidity
settlementContract() external view returns (ICowSettlement);
```

#### `router`

The router contract that manages this borrower contract. It will be called back once the flash-loan proceeds are received and is the only address that can trigger a flash loan request.

```solidity
router() external view returns (IFlashLoanRouter);
```
