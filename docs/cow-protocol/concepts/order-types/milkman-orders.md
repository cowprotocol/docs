---
sidebar_position: 5
description: "See how a Milkman order uses a price feed so a DAO can approve a trade before its execution price is known."
---

# Milkman orders

Milkman is an order placement mechanism developed by [Yearn Finance](https://yearn.fi/) in collaboration with CoW Protocol through the [CoW DAO Grants program](https://grants.cow.fi/). 

The contract allows users to utilize a price feed for their orders rather than specifying a fixed price.
This lets a DAO approve a trade before it knows the market price at execution. The selected checker and its parameters determine which prices the order accepts.

<figure className="cow-milkman-figure">
  <img src="/img/concepts/milkman-order-flow.png" alt="A DAO sends an order to Milkman, which checks the oracle price before solvers compete for settlement." />
  <figcaption>
    <ol>
      <li>The DAO funds and signs a Milkman order.</li>
      <li>The price checker uses the selected oracle to set the acceptable output.</li>
      <li>Solvers compete to settle the order within that limit.</li>
    </ol>
  </figcaption>
</figure>

[Open the full-size Milkman diagram](/img/concepts/milkman-order-flow.png)

Let's say a DAO wants to sell 10,000 WETH from its treasury for USDC.
The DAO's governance process dictates that the trade must first be put to a vote, but this means that the price of ETH will fluctuate significantly from the time the proposal is created to the time the trade actually executes.

Rather than specifying a minimum fixed number of tokens they are willing to receive for their trade, users can utilize Milkman to specify a price feed (from an oracle source such as Chainlink, Tellor, or any custom on-chain data source) that the order’s checker can use to accept or reject the proposed output.

A Milkman bot can discover the request and post the order to the CoW Protocol Order Book. Check that a bot supports your deployment and verify the resulting order UID before tracking fills.

## Getting started

Milkman follows a UniswapV2-style interface. To interact with Milkman, smart contracts need only to call the following function:

```solidity
function requestSwapExactTokensForTokens(
	uint256 amountIn,
	IERC20 fromToken,
	IERC20 toToken,
	address to,
	bytes32 appData,
	address priceChecker,
	bytes calldata priceCheckerData
)
```

Approve the root Milkman contract for the sell token first. On request, it transfers the input to a new order contract. The `appData` argument is the order metadata digest. The chosen `priceChecker` contract decides whether the proposed output meets its conditions, using `priceCheckerData` as input. [Verified mainnet ABI and contract](https://eth.blockscout.com/address/0x060373D064d0168931dE2AB8DDA7410923d06E88?tab=contract)

Price checkers have been deployed for Chainlink, Curve, SushiSwap, Uniswap V2, Uniswap V3, and combinations of these. Deployment addresses can be found [here](https://github.com/cowdao-grants/milkman/blob/main/DEPLOYMENTS.md), and the core Milkman code can be found [here](https://github.com/cowdao-grants/milkman/blob/7ace2e3ef33a8eeb218793900af1c7504c5b0f35/src/Milkman.sol). Anyone can run a [Milkman bot](https://github.com/cowprotocol/milkman-bot), which watches for new swap requests and submits eligible orders to the order book. Running a bot is fairly easy if you have a Kubernetes cluster; the instructions are in the repo.
