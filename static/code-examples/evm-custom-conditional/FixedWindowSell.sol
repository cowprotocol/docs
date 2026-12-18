// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import {IERC20} from "cowprotocol/contracts/interfaces/IERC20.sol";
import {
    BaseConditionalOrder,
    GPv2Order,
    IConditionalOrder
} from "./BaseConditionalOrder.sol";

/// @notice Educational generator for one full sell with fixed terms
/// and a fixed time window.
contract FixedWindowSell is BaseConditionalOrder {
    struct Terms {
        IERC20 sellToken;
        IERC20 buyToken;
        address receiver;
        uint256 sellAmount;
        uint256 minBuyAmount;
        uint32 validFrom;
        uint32 validTo;
        bytes32 appData;
    }

    function getTradeableOrder(
        address,
        address,
        bytes32,
        bytes calldata staticInput,
        bytes calldata offchainInput
    )
        public
        view
        override
        returns (GPv2Order.Data memory)
    {
        if (offchainInput.length != 0) {
            revert IConditionalOrder.OrderNotValid("expected empty offchain input");
        }

        Terms memory terms = abi.decode(staticInput, (Terms));
        if (
            address(terms.sellToken) == address(0)
                || address(terms.buyToken) == address(0)
                || address(terms.sellToken) == address(terms.buyToken)
                || terms.receiver == address(0)
                || terms.sellAmount == 0
                || terms.minBuyAmount == 0
                || terms.validFrom >= terms.validTo
        ) {
            revert IConditionalOrder.OrderNotValid("invalid fixed terms");
        }
        if (block.timestamp < terms.validFrom) {
            revert IConditionalOrder.PollTryAtEpoch(terms.validFrom, "window not open");
        }
        if (block.timestamp > terms.validTo) {
            revert IConditionalOrder.PollNever("window expired");
        }

        return GPv2Order.Data({
            sellToken: terms.sellToken,
            buyToken: terms.buyToken,
            receiver: terms.receiver,
            sellAmount: terms.sellAmount,
            buyAmount: terms.minBuyAmount,
            validTo: terms.validTo,
            appData: terms.appData,
            feeAmount: 0,
            kind: GPv2Order.KIND_SELL,
            partiallyFillable: false,
            sellTokenBalance: GPv2Order.BALANCE_ERC20,
            buyTokenBalance: GPv2Order.BALANCE_ERC20
        });
    }
}
