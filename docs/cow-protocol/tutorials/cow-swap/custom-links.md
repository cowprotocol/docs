---
description: "Create links that open CoW Swap with a preset network, tokens, trade amounts or recipient."
title: "Deep links to CoW Swap"
---

# Deep links to CoW Swap

[CoW Swap](https://swap.cow.fi) supports URL query parameters to allow anyone to create a custom link for sharing a specific trade with a friend or on social media, or for creating a custom link to a specific trade for your own use.

## Examples

Each example opens CoW Swap at `https://swap.cow.fi`. To adapt a link, edit the path shown below.

<div className="cow-deep-link-examples">

- [Open CoW Swap (swap by default)](https://swap.cow.fi)<br />
  `/`
- [Open the swap form](https://swap.cow.fi/#/swap)<br />
  `/#/swap`
- [Open the limit order form](https://swap.cow.fi/#/limit)<br />
  `/#/limit`
- [Open the swap form on Gnosis Chain](https://swap.cow.fi/#/100/swap)<br />
  `/#/100/swap`
- [Sell WXDAI for COW with a limit order on Gnosis Chain](https://swap.cow.fi/#/100/limit/WXDAI/COW)<br />
  `/#/100/limit/WXDAI/COW`
- [Swap 100 WETH for COW](https://swap.cow.fi/#/1/swap/WETH/COW?sellAmount=100)<br />
  `/#/1/swap/WETH/COW?sellAmount=100`
- [Buy 10,000 COW for a custom recipient (address or ENS name)](https://swap.cow.fi/#/1/swap/WETH/COW?buyAmount=10000&recipient=vitalik.eth)<br />
  `/#/1/swap/WETH/COW?buyAmount=10000&recipient=vitalik.eth`
- [Sell 2 WETH for 6,000 WXDAI with a limit order](https://swap.cow.fi/#/100/limit/WETH/WXDAI?sellAmount=2&buyAmount=6000)<br />
  `/#/100/limit/WETH/WXDAI?sellAmount=2&buyAmount=6000`

</div>

## Query parameters

Even though the main page is `swap`, each page has it's own specific URL parameters that can be set, in addition to global parameters that are used on all pages. Parameters not applicable to a page will have no effect on UI settings.

Fortunately, the `swap` and `limit` pages have the same URL query parameters!

### URL links format

#### Swap

`https://swap.cow.fi/#/<chainId>/swap/<sellTokenSymbolOrAddress>/<buyTokenSymbolOrAddress>?recipient=<recipient>&sellAmount=<sellAmount>&buyAmount=<buyAmount>`

#### Limit

`https://swap.cow.fi/#/<chainId>/limit/<sellTokenSymbolOrAddress>/<buyTokenSymbolOrAddress>?recipient=<recipient>&sellAmount=<sellAmount>&buyAmount=<buyAmount>`

### Global parameters

| **Parameter** | **Type** | **Default**             | **Description**                       |
| ------------- | -------- | ----------------------- | ------------------------------------- |
| `theme`       | String   | (determined by browser) | Sets theme to `dark` or `light` mode. |

### Swap / limit parameters

:::note

All parameters are optional. If a parameter is not set, the default value will be used.

:::

| **Parameter**              | **Type**                    | **Default**                                                               | **Description**                                                             |
| -------------------------- | --------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `chainId`                  | Integer                     | App-selected network                                                      | Specify the chain ID to make the link explicit. [EVM networks](/reference/networks-and-deployments#evm-order-books) |
| `sellTokenSymbolOrAddress` | Token `symbol` or `address` | Wrapped native token symbol for the current network (for Mainnet: `WETH`) | Sell token `symbol` or `address`                                            |
| `buyTokenSymbolOrAddress`  | Token `symbol` or `address` | Chain default (USDC where configured) | Buy token `symbol` or `address`                                             |
| `recipient`                | Address or ENS name         | Connected account when omitted                                            | Receiving address. A same-chain EVM trade can also use a resolvable ENS name. |
| `sellAmount`               | Integer or Float            | `undefined`                                                               | Amount of sell token to sell                                                |
| `buyAmount`                | Integer or Float            | `undefined`                                                               | Amount of buy token to buy                                                  |

:::caution

Set one amount on a market swap link. Use `sellAmount` to fix the input or `buyAmount` to fix the output. A limit-order link can supply both amounts to set a price. [Frontend URL handling](https://github.com/cowprotocol/cowswap/blob/d87fa6ad7445051a1c7d5e98b0130a5920c81306/apps/cowswap-frontend/src/modules/trade/hooks/useSetupTradeAmountsFromUrl.ts)

:::

:::note Wrapped native token

Each chain has a native token and it's wrapped version. Native tokens are needed to pay any applicable transaction fees.

Examples of native and wrapped tokens on EVM networks. Check current trading support in [Networks and deployments](/reference/networks-and-deployments).

- Ethereum Mainnet: [`WETH`](https://etherscan.io/address/0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2) - wrapped `ETH`
- Gnosis chain: [`WXDAI`](https://gnosisscan.io/address/0xe91D153E0b41518A2Ce8Dd3D7944Fa863463a97d) - wrapped `XDAI`
- Arbitrum one: [`WETH`](https://arbiscan.io/address/0x82af49447d8a07e3bd95bd0d56f35241523fbab1) - wrapped `ETH`
- Base: [`WETH`](https://basescan.org/address/0x4200000000000000000000000000000000000006) - wrapped `ETH`
- Avalanche: [`WAVAX`](https://snowscan.xyz/address/0xb31f66aa3c1e785363f0875a1b74e27b85fd66c7) - wrapped `AVAX`
- Polygon: [`WPOL`](https://polygonscan.com/address/0x0d500b1d8e8ef31e21c99d1db9a6444d3adf1270) - wrapped `POL`
- BNB: [`WBNB`](https://bscscan.com/address/0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c) - wrapped `BNB`
- Plasma: [`WXPL`](https://plasmascan.to/token/0x6100E367285b01F48D07953803A2d8dCA5D19873) - wrapped `XPL`
- Ink: [`WETH`](https://explorer.inkonchain.com/token/0x4200000000000000000000000000000000000006) - wrapped `ETH`
- Sepolia: [`WETH`](https://sepolia.etherscan.io/address/0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14) - wrapped `ETH`

:::
