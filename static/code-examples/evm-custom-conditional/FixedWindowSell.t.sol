// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import {IERC20} from "cowprotocol/contracts/interfaces/IERC20.sol";
import {Safe} from "safe/Safe.sol";
import {
    ExtensibleFallbackHandler,
    ERC1271,
    ISafeSignatureVerifier,
    ISignatureVerifierMuxer
} from "safe/handler/ExtensibleFallbackHandler.sol";
import {ComposableCoW, GPv2Order, IConditionalOrder} from "../src/ComposableCoW.sol";
import {FixedWindowSell} from "../src/FixedWindowSell.sol";

interface Vm {
    function etch(address where, bytes calldata code) external;
    function expectEmit(bool, bool, bool, bool, address) external;
    function expectRevert(bytes calldata revertData) external;
    function prank(address caller) external;
    function warp(uint256 timestamp) external;
}

contract SettlementDomainFixture {
    bytes32 public immutable domainSeparator = keccak256(
        abi.encode(
            keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
            keccak256("Gnosis Protocol"),
            keccak256("v2"),
            block.chainid,
            address(this)
        )
    );
}

contract FixedWindowSellTest {
    Vm private constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    address private constant OWNER = address(0xA11CE); // The test Safe
    address private constant RECEIVER = address(0xB0B);
    uint32 private constant START = 1_900_000_000;
    uint32 private constant END = START + 600;
    uint256 private constant SELL_AMOUNT = 1_000_000;
    uint256 private constant MIN_BUY_AMOUNT = 2_000_000;

    ComposableCoW private composable;
    FixedWindowSell private handler;
    IConditionalOrder.ConditionalOrderParams private params;

    event ConditionalOrderCreated(address indexed owner, IConditionalOrder.ConditionalOrderParams params);

    function setUp() public {
        composable = new ComposableCoW(address(new SettlementDomainFixture()));
        handler = new FixedWindowSell();

        // Install the pinned Safe runtime in the local test EVM. Prank supplies caller context only.
        vm.etch(OWNER, type(Safe).runtimeCode);
        address[] memory controllers = new address[](1);
        controllers[0] = address(this);
        Safe(payable(OWNER))
            .setup(controllers, 1, address(0), "", address(new ExtensibleFallbackHandler()), address(0), 0, payable(0));
        bytes32 domain = composable.domainSeparator();
        vm.prank(OWNER);
        ISignatureVerifierMuxer(OWNER).setDomainVerifier(domain, ISafeSignatureVerifier(address(composable)));

        params = IConditionalOrder.ConditionalOrderParams({
            handler: IConditionalOrder(address(handler)),
            salt: keccak256("fixed-window-fixture"),
            staticInput: abi.encode(
                FixedWindowSell.Terms({
                    sellToken: IERC20(address(0x101)),
                    buyToken: IERC20(address(0x102)),
                    receiver: RECEIVER,
                    sellAmount: SELL_AMOUNT,
                    minBuyAmount: MIN_BUY_AMOUNT,
                    validFrom: START,
                    validTo: END,
                    appData: bytes32(0)
                })
            )
        });
        vm.prank(OWNER);
        composable.create(params, false);
    }

    function testTooEarly() public {
        vm.warp(START - 1);
        vm.expectRevert(abi.encodeWithSelector(IConditionalOrder.PollTryAtEpoch.selector, START, "window not open"));
        composable.getTradeableOrderWithSignature(OWNER, params, "", new bytes32[](0));
    }

    function testEligibleReturnsExactTermsAndVerifies() public {
        vm.warp(START);
        (GPv2Order.Data memory order, bytes memory signature) =
            composable.getTradeableOrderWithSignature(OWNER, params, "", new bytes32[](0));
        require(address(order.sellToken) == address(0x101) && address(order.buyToken) == address(0x102), "tokens");
        require(order.receiver == RECEIVER && order.validTo == END && order.appData == bytes32(0), "recipient/expiry");
        require(order.sellAmount == SELL_AMOUNT && order.buyAmount == MIN_BUY_AMOUNT && order.feeAmount == 0, "amounts");
        require(order.kind == GPv2Order.KIND_SELL && !order.partiallyFillable, "fill mode");
        require(
            order.sellTokenBalance == GPv2Order.BALANCE_ERC20 && order.buyTokenBalance == GPv2Order.BALANCE_ERC20,
            "token balances"
        );
        bytes32 digest = GPv2Order.hash(order, composable.domainSeparator());
        require(ERC1271(OWNER).isValidSignature(digest, signature) == ERC1271.isValidSignature.selector, "signature");
    }

    function testExpiryIncludesValidToButStopsAfterwards() public {
        vm.warp(END);
        composable.getTradeableOrderWithSignature(OWNER, params, "", new bytes32[](0));
        vm.warp(END + 1);
        vm.expectRevert(abi.encodeWithSelector(IConditionalOrder.PollNever.selector, "window expired"));
        composable.getTradeableOrderWithSignature(OWNER, params, "", new bytes32[](0));
    }

    function testRepeatUidEvenWithDifferentRegistrationSalt() public {
        vm.warp(START);
        (GPv2Order.Data memory first,) = composable.getTradeableOrderWithSignature(OWNER, params, "", new bytes32[](0));
        bytes32 firstParamsHash = composable.hash(params);

        vm.warp(START + 1);
        (GPv2Order.Data memory second,) = composable.getTradeableOrderWithSignature(OWNER, params, "", new bytes32[](0));
        require(keccak256(_uid(first)) == keccak256(_uid(second)), "UID changed with time");

        params.salt = keccak256("different salt");
        require(composable.hash(params) != firstParamsHash, "registration hash should change");
        vm.prank(OWNER);
        composable.create(params, false);
        (GPv2Order.Data memory third,) = composable.getTradeableOrderWithSignature(OWNER, params, "", new bytes32[](0));
        require(keccak256(_uid(first)) == keccak256(_uid(third)), "UID changed with salt");
    }

    function testRejectRelayInputAndChangedTerms() public {
        vm.warp(START);
        vm.expectRevert(
            abi.encodeWithSelector(IConditionalOrder.OrderNotValid.selector, "expected empty offchain input")
        );
        composable.getTradeableOrderWithSignature(OWNER, params, abi.encode(uint256(1)), new bytes32[](0));

        (GPv2Order.Data memory order,) = composable.getTradeableOrderWithSignature(OWNER, params, "", new bytes32[](0));
        order.buyAmount -= 1;
        _expectInvalidDigest(order);

        order.buyAmount = MIN_BUY_AMOUNT;
        order.receiver = address(0xBAD);
        _expectInvalidDigest(order);
    }

    function testCreateCalldataDispatchAndRemoval() public {
        params.salt = keccak256("dispatch fixture");
        bytes32 paramsHash = keccak256(abi.encode(params));
        require(paramsHash == composable.hash(params), "params hash mismatch");

        vm.expectEmit(true, false, false, true, address(composable));
        emit ConditionalOrderCreated(OWNER, params);
        vm.prank(OWNER);
        (bool created,) = address(composable).call(abi.encodeCall(ComposableCoW.create, (params, true)));
        require(created && composable.singleOrders(OWNER, paramsHash), "create failed");

        vm.warp(START);
        (GPv2Order.Data memory order, bytes memory signature) =
            composable.getTradeableOrderWithSignature(OWNER, params, "", new bytes32[](0));
        bytes32 digest = GPv2Order.hash(order, composable.domainSeparator());
        vm.prank(OWNER);
        composable.remove(paramsHash);
        require(!composable.singleOrders(OWNER, paramsHash), "authorization remains");
        vm.expectRevert(abi.encodeWithSelector(ComposableCoW.SingleOrderNotAuthed.selector));
        ERC1271(OWNER).isValidSignature(digest, signature);
    }

    function _uid(GPv2Order.Data memory order) private view returns (bytes memory uid) {
        uid = new bytes(56);
        GPv2Order.packOrderUidParams(uid, GPv2Order.hash(order, composable.domainSeparator()), OWNER, order.validTo);
    }

    function _expectInvalidDigest(GPv2Order.Data memory order) private {
        bytes32 domain = composable.domainSeparator();
        bytes32 digest = GPv2Order.hash(order, domain);
        bytes32 paramsHash = composable.hash(params);
        bytes memory staticInput = params.staticInput;
        vm.expectRevert(abi.encodeWithSelector(IConditionalOrder.OrderNotValid.selector, "invalid hash"));
        handler.verify(OWNER, address(this), digest, domain, paramsHash, staticInput, "", order);
    }
}
