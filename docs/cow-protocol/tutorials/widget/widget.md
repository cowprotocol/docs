---
sidebar_position: 4
---

# CoW Swap Widget

Integrate the power of `CoW Swap` into your product!
With the widget, you can create an incredible trading interface. Specify the required pair of currencies, customize the
look and much more!

Create your own widget using the configurator <https://widget.cow.fi>.

![Demo](/img/tutorials/widget.png)

## Install

```bash
yarn add @cowprotocol/widget-lib
```

```bash
npm install @cowprotocol/widget-lib
```

## Quick start

```typescript
import { createCowSwapWidget, CowSwapWidgetParams } from '@cowprotocol/widget-lib'

// HTML element where the widget will be rendered
const widgetContainer = document.getElementById('cowswap-widget')

const params: CowSwapWidgetParams = {
  appCode: 'NAME-OF-YOUR-APP', // Add here the name of your app. e.g. "Pig Swap"
  rootStyle: {
    width: '600px',
    height: '640px',
  },
  sell: { asset: 'DAI' },
  buy: { asset: 'USDC', amount: '0.1' },
}

createCowSwapWidget(widgetContainer, { params })
```

## React

If your app is built with React, use the [`@cowprotocol/widget-react`](https://www.npmjs.com/package/@cowprotocol/widget-react) wrapper instead. It renders the same widget as a React component and accepts the same `CowSwapWidgetParams`:

```bash
yarn add @cowprotocol/widget-react
```

```bash
npm install @cowprotocol/widget-react
```

```tsx
import { CowSwapWidget, CowSwapWidgetParams } from '@cowprotocol/widget-react'

const params: CowSwapWidgetParams = {
  appCode: 'NAME-OF-YOUR-APP', // Add here the name of your app. e.g. "Pig Swap"
  rootStyle: {
    width: '600px',
    height: '700px',
  },
  tradeType: 'swap',
}

function App() {
  return <CowSwapWidget params={params} onReady={() => console.log('Widget ready')} />
}
```

All configuration described in the rest of this guide applies to the React component as well.

## App key

You must specify the `appCode` parameter when initializing the widget. This parameter is used to identify the source of
orders.  
The key must be a UTF8 string of up to 50 chars.  
It will be a part of orders meta-data, see more in
the [app data docs](/cow-protocol/reference/core/intents/app-data).

## Partner fee

You may participate in the Partner Fee program to collect fee on [Market order](/cow-protocol/concepts/order-types/market-orders) trades executed by your users through the Widget by
adding the following parameter to your Widget:

```typescript
import { createCowSwapWidget, CowSwapWidgetParams } from '@cowprotocol/widget-lib'

const widgetContainer = document.getElementById('cowswap-widget')

const params: CowSwapWidgetParams = {
  partnerFee: {
    bps: 50, // 0.5%
    recipient: '0x0000000000000000000000000000000000000000', // Fee destination address
  },
}

createCowSwapWidget(widgetContainer, { params })
```

This configuration will apply a partner fee for all networks and trade types (swaps, limit orders, TWAPs, etc.). You can use [Flexible config](#flexible-config) for having more flexibility, or [Advanced configuration](#advanced-configuration) to have even more control over the partner fee configuration parameters.

### Flexible config

Both `bps` and `recipient` can be set for different chains and different trade types (swap/limit/advanced).

Below you can see the `partnerFee` configuration variations:

```typescript
import { PartnerFee, SupportedChainId, TradeType } from '@cowprotocol/widget-lib'

// The fee is 1% for all trades on all chains
const a: PartnerFee = { bps: 100, recipient: '0x0000000000000000000000000000000000000000' }

// Different fee per network and per trade type, same recipient for all
const b: PartnerFee = {
  bps: {
    [SupportedChainId.MAINNET]: { [TradeType.SWAP]: 100, [TradeType.LIMIT]: 50, [TradeType.ADVANCED]: 30 },
    [SupportedChainId.ARBITRUM_ONE]: { [TradeType.SWAP]: 100, [TradeType.LIMIT]: 50, [TradeType.ADVANCED]: 30 },
    [SupportedChainId.BASE]: { [TradeType.SWAP]: 100, [TradeType.LIMIT]: 50, [TradeType.ADVANCED]: 30 },
    [SupportedChainId.GNOSIS_CHAIN]: { [TradeType.SWAP]: 100, [TradeType.LIMIT]: 50, [TradeType.ADVANCED]: 30 },
    [SupportedChainId.AVALANCHE]: { [TradeType.SWAP]: 100, [TradeType.LIMIT]: 50, [TradeType.ADVANCED]: 30 },
    [SupportedChainId.POLYGON]: { [TradeType.SWAP]: 100, [TradeType.LIMIT]: 50, [TradeType.ADVANCED]: 30 },
    [SupportedChainId.BNB]: { [TradeType.SWAP]: 100, [TradeType.LIMIT]: 50, [TradeType.ADVANCED]: 30 },
    [SupportedChainId.LINEA]: { [TradeType.SWAP]: 100, [TradeType.LIMIT]: 50, [TradeType.ADVANCED]: 30 },
    [SupportedChainId.PLASMA]: { [TradeType.SWAP]: 100, [TradeType.LIMIT]: 50, [TradeType.ADVANCED]: 30 },
    [SupportedChainId.SEPOLIA]: { [TradeType.SWAP]: 100, [TradeType.LIMIT]: 50, [TradeType.ADVANCED]: 30 },
  },
  recipient: '0x0000000000000000000000000000000000000000',
}

// Same fee for all, different recipient per network and per trade type
const c: PartnerFee = {
  bps: 100,
  recipient: {
    [TradeType.SWAP]: {
      [SupportedChainId.MAINNET]: '0x...a',
      [SupportedChainId.ARBITRUM_ONE]: '0x...b',
      [SupportedChainId.BASE]: '0x...bb',
      [SupportedChainId.GNOSIS_CHAIN]: '0x...c',
      [SupportedChainId.AVALANCHE]: '0x...c',
      [SupportedChainId.POLYGON]: '0x...c',
      [SupportedChainId.BNB]: '0x...c',
      [SupportedChainId.LINEA]: '0x...c',
      [SupportedChainId.PLASMA]: '0x...c',
      [SupportedChainId.SEPOLIA]: '0x...d',
    },
    [TradeType.LIMIT]: {
      [SupportedChainId.MAINNET]: '0x...e',
      [SupportedChainId.ARBITRUM_ONE]: '0x...f',
      [SupportedChainId.BASE]: '0x...ff',
      [SupportedChainId.GNOSIS_CHAIN]: '0x...g',
      [SupportedChainId.AVALANCHE]: '0x...x',
      [SupportedChainId.POLYGON]: '0x...y',
      [SupportedChainId.BNB]: '0x...y',
      [SupportedChainId.LINEA]: '0x...y',
      [SupportedChainId.PLASMA]: '0x...y',
      [SupportedChainId.SEPOLIA]: '0x...h',
    },
    [TradeType.ADVANCED]: {
      [SupportedChainId.MAINNET]: '0x...j',
      [SupportedChainId.ARBITRUM_ONE]: '0x...i',
      [SupportedChainId.BASE]: '0x...ii',
      [SupportedChainId.GNOSIS_CHAIN]: '0x...k',
      [SupportedChainId.AVALANCHE]: '0x...z',
      [SupportedChainId.POLYGON]: '0x...t',
      [SupportedChainId.BNB]: '0x...t',
      [SupportedChainId.LINEA]: '0x...t',
      [SupportedChainId.PLASMA]: '0x...t',
      [SupportedChainId.SEPOLIA]: '0x...l',
    },
  },
}
```

See [FlexibleConfig](https://github.com/cowprotocol/cowswap/blob/develop/libs/widget-lib/src/types.ts) type for more information.

### Advanced configuration

The `partnerFee` parameter can be set in a more advanced way using events.
For example, you can define different fees for different assets:

```typescript
import { createCowSwapWidget, CowSwapWidgetParams, CowEventListeners, CowEvents } from '@cowprotocol/widget-lib'

const container = document.getElementById('cowswap-widget')

let updateParams = null

const recipient = '0x0000000000000000000000000000000000000000'

const defaultPartnerFee = { bps: 50, recipient }

const params: CowSwapWidgetParams = { appCode: 'YOUR_APP_ID', partnerFee: defaultPartnerFee }

const listeners: CowEventListeners = [
  {
    event: CowEvents.ON_CHANGE_TRADE_PARAMS,
    handler: (event) => {
      if (!updateParams) return

      if (event.sellToken.symbol === 'DAI') {
        updateParams({ partnerFee: { bps: 20, recipient } })
      } else if (event.sellToken.symbol === 'USDC') {
        updateParams({ partnerFee: { bps: 10, recipient } })
      } else {
        updateParams({ partnerFee: defaultPartnerFee })
      }
    },
  },
]

const widget = createCowSwapWidget(container, { params, listeners })

updateParams = widget.updateParams
```

### Fee BPS

The fee in basis points (BPS). One basis point is equivalent to 0.01% (1/100th of a percent).

:::note

The fee cannot exceed 1% (100 bps).

:::

### Recipient

The recipient is the address to which the fee will be sent.

Make sure that the fee recipient address exists on the respective network defined in the parameters.
For example, if you use a Safe as a recipient and the Safe was created on Ethereum mainnet, then for Gnosis Chain you must create **another** Safe and set it as a fee recipient.

As a fee recipient, you can specify either string or a key-value pair in the format `chainId: recipientAddress`:

```typescript
import type { CowSwapWidgetParams, SupportedChainId } from '@cowprotocol/widget-lib'

const params: CowSwapWidgetParams = {
  partnerFee: {
    bps: 50, // 0.5%
    recipient: { 1: '0x0000000000000000000000000000000000000001', 100: '0x0000000000000000000000000000000000000002' },
  },
}
```

Once you have set up the partner fee, you will see the fee in the CoW Swap UI:

![Partner fee](/img/tutorials/partner-fee.png)

[Terms and conditions](https://cow.fi/widget/terms-and-conditions) apply.

See [here](/governance/fees/partner-fee) for detailed info about fee calculation and examples.

---

## Slippage configuration

The widget supports declarative slippage settings. This allows you to fine‑tune the minimum, maximum and default slippage per network.

### Types

```ts
/** Slippage expressed in basis points (1 % = 100 bps) */
export interface SlippageConfig {
  /** Lower bound. Values below this will be clamped */
  min?: number
  /** Upper bound. Values above this will be clamped */
  max?: number
  /** Default slippage */
  defaultValue?: number
}

export type FlexibleSlippageConfig = FlexibleConfig<SlippageConfig>
```

_All values are **basis points** (bps)._

### Parameter

Add the `slippage` field to `CowSwapWidgetParams`:

```ts
import { createCowSwapWidget, CowSwapWidgetParams } from '@cowprotocol/widget-lib'

const params: CowSwapWidgetParams = {
  appCode: 'YOUR_APP_ID',
  slippage: {
    // Global rule – applies to every network
    min: 50, // 0.50 %
    max: 300, // 3.00 %
    defaultValue: 100, // 1.00 %
  },
}
```

Or configure per‑network rules using the same [FlexibleConfig](https://github.com/cowprotocol/cowswap/blob/develop/libs/widget-lib/src/types.ts) pattern as `partnerFee`:

```ts
import { SupportedChainId } from '@cowprotocol/widget-lib'

const params: CowSwapWidgetParams = {
  slippage: {
    [SupportedChainId.MAINNET]: { min: 1, max: 3900, defaultValue: 3000 },
    [SupportedChainId.BASE]: { min: 500, max: 5000, defaultValue: 600 },
  },
}
```

### Behaviour & validation

| Rule               | Description                                                                                                                                                                                     |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Ranges**         | `min ≥ 0`, `max ≤ 5000` (50 %), `min ≤ defaultValue ≤ max`, `min < max`                                                                                                                         |
| **Defaults**       | If the user doesn’t specify a slippage, the widget falls back to `defaultValue`                                                                                                                 |
| **Auto slippage**  | If the auto-slippage is less than or equal to `defaultValue`, the swap will use `defaultValue`                                                                                                  |
| **ETH‑Flow floor** | When `defaultValue < 200` bps (2 %) for Ethereum Mainnet or `defaultValue < 50` (0.5 %) for other networks and the trade is _ETH‑Flow_, the widget will force the slippage to **2 %**/**0.5 %** |

### Example JSON (Configurator ready)

```json
{
  "slippage": {
    "1": { "min": 1, "max": 3900, "defaultValue": 3000 },
    "8453": { "min": 500, "max": 5000, "defaultValue": 600 }
  }
}
```

Paste the snippet into **RAW JSON params** → open the **Swap** form → check that the Settings panel reflects the configured slippage.

---

## Wallet provider

You can pass the wallet provider from your application to seamlessly use the widget as part of your application.
Alternatively, you can omit the provider, in this case the widget will work in standalone mode, letting users connect
any wallet supported in CoW Swap.

A provider must comply with [EIP-1193](https://eips.ethereum.org/EIPS/eip-1193) and implement the interface:

```typescript
interface EthereumProvider {
  on(event: string, args: unknown): void

  request<T>(params: JsonRpcRequest): Promise<T>

  enable(): Promise<void>
}

interface JsonRpcRequest {
  id: number
  method: string
  params: unknown[]
}
```

An example of connecting a widget to Rabby Wallet or Metamask:

```typescript
import { createCowSwapWidget, CowSwapWidgetParams } from '@cowprotocol/widget-lib'

createCowSwapWidget(document.getElementById('cowswap-widget'), {
  params: { appCode: 'NAME-OF-YOUR-APP' }, // Add here the name of your app. e.g. "Pig Swap"
  provider: window.ethereum, // <-------
})
```

### RPC URLs

When you pass your own provider (`standaloneMode: false`), the widget still reads chain data through CoW Swap's RPCs. Use `rpcUrls` to replace them with your own RPC, per network:

```typescript
import { createCowSwapWidget, CowSwapWidgetParams } from '@cowprotocol/widget-lib'

const params: CowSwapWidgetParams = {
  appCode: 'NAME-OF-YOUR-APP',
  standaloneMode: false,
  rpcUrls: {
    1: 'https://eth.your-rpc.example',
    42161: 'https://arb.your-rpc.example',
  },
}

createCowSwapWidget(document.getElementById('cowswap-widget'), { params, provider: window.ethereum })
```

- `createCowSwapWidget` and `updateParams` throw if a URL isn't `https`, or if `standaloneMode` isn't explicitly `false`.
- Networks left out keep CoW Swap's RPCs.
- When your RPC fails, some reads, including balances, fall back to Reown's RPC (`rpc.walletconnect.org`), except on Ink, Plasma and Robinhood. Other reads have no fallback.
- If CoW Swap's balance service is down, the widget polls token balances for the active token lists through your RPC, about every 30 seconds.
- The URLs are sent in the widget iframe URL and may appear in error reports. Use domain-restricted API keys, not secret ones.
- Changing `rpcUrls` with `updateParams` reloads the widget iframe.

In the [widget configurator](https://widget.cow.fi), set it under Advanced → "RPC URL" (one field per network, dapp mode only).

## Configuration

### `CowSwapWidgetParams`

> All params are optional

| Parameter                             | Type                   | Default             | Description                                                                                                                                                                                                                                                                                                                |
| ------------------------------------- | ---------------------- | ------------------- |----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `appCode`                             | `string`               | ---                 | The unique identifier of the widget consumer. Please fill the form to let us know a little about you: <https://cowprotocol.typeform.com/to/rONXaxHV>.                                                                                                                                                                      |
| `width`                               | `string`               | `'400px'`           | The width of the widget in CSS values (px, vh, etc.).                                                                                                                                                                                                                                                                      |
| `height`                              | `string`               | `'600px'`           | The height of the widget in CSS values (px, vh, etc.).                                                                                                                                                                                                                                                                     |
| `maxHeight`                           | `number`               | ---                 | The widget automatically adjusts its height depending on the content. By default, the maximum height is `body.offsetHeight`, but it can be customized using the `maxHeight` parameter.                                                                                                                                     |
| `chainId`                             | `number`               | 1                   | The blockchain ID on which the trade will take place. Check swap.cow.fi to see the list of all supported chains.                                                                                                                                                                                                           |
| `targetChainId`                       | `number`               | ---                 | The ID of a network to bridge the output token to.                                                                                                                                                                                                                                                                         |
| `tradeType`                           | `TradeType`            | `'swap'`            | The type of trade. Can be `swap`, `limit`, or `advanced`.                                                                                                                                                                                                                                                                  |
| `sell`                                | `TradeAsset`           | Same as swap.cow.fi | An object containing information about the sell asset. Example: `{ asset: 'WBTC', amount: '12' }` or `{ asset: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48' }`.                                                                                                                                                            |
| `buy`                                 | `TradeAsset`           | ---                 | An object containing information about the buy asset. Example: `{ asset: 'WBTC', amount: '12' }` or `{ asset: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48' }`.                                                                                                                                                             |
| `enabledTradeTypes`                   | `Array<TradeType>`     | All are enabled     | CoW Swap provides three trading widgets: `swap`, `limit` and `advanced` orders. Using this option you can narrow down the list of available trading widgets.                                                                                                                                                               |
| `forcedOrderDeadline`                 | `ForcedOrderDeadline`  | ---                 | Order deadline in minutes. Either a single value applied to each individual order type accordingly or an optional individual value per order type. When set, users won't be able to edit the deadline. Accepted values: single for all `123` OR per TradeType `{"swap": 15, "limit": 666}` OR per network `{1: 35, 100: 5}`. |
| `baseUrl`                             | `string`               | https://swap.cow.fi | The base URL of the widget. Defaults to the production environment. Only `https` origins are accepted (except `http` on local dev hosts such as `localhost` or `127.0.0.1`).                                                                                                                                               |
| `trustedOrigin`                       | `string`               | ---                 | Overrides the origin trusted for postMessage communication with the widget iframe. Defaults to the origin derived from `baseUrl`.                                                                                                                                                                                          |
| `locale`                              | `string`               | ---                 | Forces the widget locale. Accepts supported locales like `en-US` or fuzzy values like `en`.                                                                                                                                                                                                                                |
| `theme`                               | `CowSwapTheme`         | `'light'`           | The theme of the widget (`'dark'` or `'light'`). You can also pass a `CowSwapWidgetPalette` object for custom colors. See [Custom theme](#custom-theme) section for more details.                                                                                                                                          |
| `tokenLists`                          | `string[]`             | ---                 | CoW Swap uses the [token lists standard](https://tokenlists.org) for flexible token management. Using this option you can set any token list you want. See also `customTokens` for programmatic token addition.                                                                                                            |
| `sellTokenLists`                      | `string[]`             | ---                 | Token lists (as URLs) to use in the sell token selector. Also contributes to the globally enabled list set. Falls back to `tokenLists` if omitted.                                                                                                                                                                         |
| `buyTokenLists`                       | `string[]`             | ---                 | Token lists (as URLs) to use in the buy token selector. Also contributes to the globally enabled list set. Falls back to `tokenLists` if omitted.                                                                                                                                                                          |
| `customTokens`                        | `TokenInfo[]`          | ---                 | Use tokens not in the default token lists by passing an array of ERC-20 token info objects. See also `tokenLists` for list-based configuration.                                                                                                                                                                            |
| `hideRecentTokens`                    | `boolean`              | false               | Hides the "Recent tokens" section in the token selector.                                                                                                                                                                                                                                                                   |
| `hideFavoriteTokens`                  | `boolean`              | false               | Hides the "Favorite tokens" section in the token selector.                                                                                                                                                                                                                                                                 |
| `prioritizedTokens`                   | `Partial<Record<TargetChainId, string[]>>` | ---     | Token addresses per network to move up in the token selector, right after the native token and the tokens the wallet holds. See [Prioritized tokens](#prioritizedtokens) section for more details.                                                                                                                        |
| `disableTokenImport`                  | `boolean`              | false               | Disables adding custom tokens and custom token lists by the user.                                                                                                                                                                                                                                                          |
| `disableEIP2612Permits`               | `boolean`              | false               | Disables the EIP-2612 permit signing flow. When `true`, the widget never signs an off-chain permit and always sends an on-chain approval transaction, even for tokens that support permit.                                                                                                                                  |
| `disableInfiniteApprove`              | `boolean`              | false               | Disables infinite (`MAX_UINT256`) ERC-20 approvals. When `true`, every approval transaction approves only the exact trade-size amount, and the "Partial approval" toggle in Settings is shown but locked on.                                                                                                                |
| `partnerFee`                          | `PartnerFee`           | ---                 | Enables a fee for all trades in the widget. See [Partner fee](#partner-fee) section for more details.                                                                                                                                                                                                                      |
| `slippage`                            | `FlexibleSlippageConfig`       | ---                 | Sets slippage settings globally or per network. See [Slippage configuration](#slippage-configuration) section for more details.                                                                                                                                                                                            |
| `disableTrade`                        | `object`               | ---                 | Conditions to control the ability to trade. Accepts `{ whenPriceImpactIsUnknown?: boolean, whenPriceImpactIsHigherThan?: number }`.                                                                                                                                                                                        |
| `tokenPairConstraints`                | `object[]`             | ---                 | Restricts trading to specific token pairs. Each entry is `{ sell: { address, chainId }, buy: { address, chainId } }`. See [Token pair constraints](#token-pair-constraints) section for more details.                                                                                                                      |
| `disableToastMessages`                | `boolean`              | false               | Disables pop-up notifications in the widget. You may want to handle these events yourself via the events API. See [Events handling](#events-handling) section for more details.                                                                                                                                            |
| `disablePostedOrderConfirmationModal` | `boolean`              | false               | Disables the confirmation modal shown after posting an order.                                                                                                                                                                                                                                                              |
| `disableProgressBar`                  | `boolean`              | false               | Disables the progress bar shown after a swap order is placed.                                                                                                                                                                                                                                                              |
| `disablePostTradeTips`                | `boolean`              | false               | Disables CoW Swap educational tips shown after a trade completes.                                                                                                                                                                                                                                                          |
| `disableCrossChainSwap`               | `boolean`              | false               | Disables cross-chain swaps (aka Swap and Bridge) feature.                                                                                                                                                                                                                                                                  |
| `disableCustomRecipient`              | `boolean`              | false               | Disables setting a custom recipient for all trading widgets (swap, limit, twap). Note: cross-chain swaps rely on custom recipient functionality, so set `disableCrossChainSwap` to `true` as well if you want the recipient to always equal the order owner.                                                                |
| `disableWindowOpen`                   | `boolean`              | false               | When `true`, the host page will not use `window.open` to open links requested by the widget.                                                                                                                                                                                                                               |
| `standaloneMode`                      | `boolean`              | false               | When enabled, the widget uses its own Ethereum provider and the user can connect a wallet from within the widget.                                                                                                                                                                                                          |
| `rpcUrls`                             | `Partial<Record<TargetChainId, string>>` | ---               | Your own RPC URL per network, used instead of CoW Swap's RPCs. `https` only. Requires `standaloneMode: false`. Networks left out keep CoW Swap's RPCs. See [RPC URLs](#rpc-urls) section for more details.                                                                                                                 |
| `hideNetworkSelector`                 | `boolean`              | false               | Hides the network selector in the widget UI.                                                                                                                                                                                                                                                                               |
| `hideLogo`                            | `boolean`              | false               | Hides the logo in the widget.                                                                                                                                                                                                                                                                                              |
| `hideBridgeInfo`                      | `boolean`              | false               | Hides bridge info in the swap form.                                                                                                                                                                                                                                                                                        |
| `hideWrapBanner`                      | `boolean`              | false               | Hides the banner suggesting to wrap the native token (e.g. ETH to WETH), shown below the Swap button when selling the native token. Useful when your integration does not support wrapping.                                                                                                                                |
| `hideOrdersTable`                     | `boolean`              | false               | Hides the orders table on limit and advanced forms. Warning! When `true`, users won't be able to see their order status, history, or cancel active orders.                                                                                                                                                                 |
| `sounds`                              | `CowSwapWidgetSounds`  | ---                 | Configure notification sounds. Provide a URL to an audio file, or set to `null` to disable a sound. See [Sounds](#sounds) section for more details.                                                                                                                                                                        |
| `images`                              | `CowSwapWidgetImages`  | ---                 | Replace default widget images (e.g. the empty orders illustration). See [Images](#images) section for more details.                                                                                                                                                                                                        |
| `content`                             | `CowSwapWidgetContent` | ---                 | Customizable labels and content. Allows overriding the fee label (`feeLabel`) and fee tooltip markdown (`feeTooltipMarkdown`).                                                                                                                                                                                             |
| `hooks`                               | `object`               | ---                 | Hooks invoked before key actions, each returning a `boolean` (or `Promise<boolean>`) to allow or block the action: `onBeforeApproval`, `onBeforeWrapOrUnwrap`, `onBeforeTrade`, `onBeforeOrderCancel`, `onBeforeOrdersCancel`.                                                                                              |

## Custom theme

By setting custom colors you can very flexibly control the appearance of the widget.  
To do this, you need to pass an object of type `CowSwapWidgetPalette` to the `theme` parameter.

You actually can specify only 2 or 3 basic colors, the rest of the palette is efficiently derived (also with the help of the [color2k](https://github.com/ricokahler/color2k) library to get 'AA' rated text/background color contrasts).

Example:

```typescript
import { createCowSwapWidget, CowSwapWidgetParams, CowSwapWidgetPalette } from '@cowprotocol/widget-lib'

const widgetContainer = document.getElementById('cowswap-widget')

// Set custom colors
const theme: CowSwapWidgetPalette = {
  baseTheme: 'light',
  primary: '#00ff85',
  background: '#f7f7f7',
  paper: '#1a4435',
  text: '#ffffff',
  warning: '#ffb700',
  alert: '#b8ffb2',
  success: '#19ff64',
}
const params: CowSwapWidgetParams = {
  appCode: 'NAME-OF-YOUR-APP', // Add here the name of your app. e.g. "Pig Swap"
  theme,
}

createCowSwapWidget(widgetContainer, { params })
```

Try it yourself: <https://widget.cow.fi>.

![Custom theme](/img/tutorials/custom-theme.png)

## Custom tokens

CoW Swap uses the [token lists standard](https://tokenlists.org), which allows flexible and decentralized management of assets for trading.  
You can manage the list of tokens in CoW Swap UI:

![Tokens management](/img/tutorials/widget-tokens-management.png)

In the widget you have two options to add custom tokens:

- using `tokenLists` parameter
- using `customTokens` parameter

### `tokenLists`

In this parameter you can specify the URL or ENS address of the token list.

> How to create and deploy your own token list you can find in the [guide](https://hackmd.io/@mastercow/creating-custom-token-lists).

```typescript
import { createCowSwapWidget, CowSwapWidgetParams } from '@cowprotocol/widget-lib'

const container = document.getElementById('cowswap-widget')

const params: CowSwapWidgetParams = { tokenLists: ['https://files.cow.fi/tokens/CowSwap.json'] }

createCowSwapWidget(container, { params })
```

### `customTokens`

If you want to use tokens that are not included in the default token lists, you can add them programmatically by passing an array of ERC-20 tokens info.

```typescript
import { createCowSwapWidget, CowSwapWidgetParams, TokenInfo } from '@cowprotocol/widget-lib'

const container = document.getElementById('cowswap-widget')

const customTokens: TokenInfo[] = [
  {
    chainId: 1,
    address: '0x69D29F1b0cC37d8d3B61583c99Ad0ab926142069',
    name: 'ƎԀƎԀ',
    decimals: 9,
    symbol: 'ƎԀƎԀ',
    logoURI: 'https://assets.coingecko.com/coins/images/31948/large/photo_2023-09-25_14-05-49.jpg?1696530754',
  },
  {
    chainId: 1,
    address: '0x9F9643209dCCe8D7399D7BF932354768069Ebc64',
    name: 'Invest Club Global',
    decimals: 18,
    symbol: 'ICG',
    logoURI: 'https://assets.coingecko.com/coins/images/34316/large/thatone_200%281%29.png?1704621005',
  },
]

const params: CowSwapWidgetParams = { customTokens }

createCowSwapWidget(container, { params })
```

### `prioritizedTokens`

Use `prioritizedTokens` to move your own tokens up the "All tokens" list in the token selector, without hiding the others. The list is keyed by chain id, and the selector uses the list of the network it shows, including a bridge destination network.

The list is ordered as follows:

1. The native token
2. Tokens the wallet holds (a prioritized token with a balance stays in this group)
3. Prioritized tokens without a balance, in the configured order
4. All other tokens

Only the order changes: prioritized tokens get no badge or separate section. Search results, "Favorite tokens" and "Recent tokens" are unchanged. Addresses missing from the active token lists are skipped; add them with [`customTokens`](#customtokens).

```typescript
import { createCowSwapWidget, CowSwapWidgetParams } from '@cowprotocol/widget-lib'

const container = document.getElementById('cowswap-widget')

const params: CowSwapWidgetParams = {
  prioritizedTokens: {
    1: [
      '0x7f39C581F595B53c5cb19bD0b3f8dA6c935E2Ca0', // wstETH
      '0x5A98FcBEA516Cf06857215779Fd812CA3beF1B32', // LDO
    ],
    42161: ['0x2f2a2543B76A4166549F7aaB2e75Bef0aefC5B0f'], // WBTC
  },
}

createCowSwapWidget(container, { params })
```

In the [widget configurator](https://widget.cow.fi), set it under Tokens → "Prioritized tokens", one address per line.

---

## Token pair constraints

The `tokenPairConstraints` parameter lets you restrict the widget so that only specific token pairs can be traded. When set, the sell and buy token selectors will be locked to the configured pairs.

Each entry in the array specifies a sell token and a buy token by their contract address and chain ID:

```typescript
import { createCowSwapWidget, CowSwapWidgetParams, SupportedChainId } from '@cowprotocol/widget-lib'

const params: CowSwapWidgetParams = {
  appCode: 'YOUR_APP_ID',
  tokenPairConstraints: [
    {
      sell: { address: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', chainId: SupportedChainId.MAINNET }, // USDC
      buy: { address: '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2', chainId: SupportedChainId.MAINNET },  // WETH
    },
    {
      sell: { address: '0x6b175474e89094c44da98b954eedeac495271d0f', chainId: SupportedChainId.MAINNET }, // DAI
      buy: { address: '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2', chainId: SupportedChainId.MAINNET },  // WETH
    },
  ],
}

createCowSwapWidget(document.getElementById('cowswap-widget'), { params })
```

When `tokenPairConstraints` contains only one entry, the widget locks directly to that pair. When multiple entries are provided, the user can switch between them but cannot select arbitrary tokens.

---

## Events handling

The widget provides a bus of events that occur in the widget.  
Using it, you can receive notifications, for example, when an order has been executed or when an approval transaction has been mined.

Separately, it is worth noting the `ON_TOAST_MESSAGE` event; it occurs every time any notification is displayed in CoW Swap.
To avoid double display of notifications, enable the `disableToastMessages` option in the widget configurations.

> A list of all possible events can be found in the source code on [Github](https://github.com/cowprotocol/cowswap/blob/develop/libs/events/src/types/events.ts).

### Events usage example

```typescript
import { createCowSwapWidget, CowSwapWidgetParams, CowEventListeners, CowEvents } from '@cowprotocol/widget-lib'

const container = document.getElementById('cowswap-widget')

const params: CowSwapWidgetParams = { appCode: 'YOUR_APP_ID' }

const listeners: CowEventListeners = [
  { event: CowEvents.ON_TOAST_MESSAGE, handler: (event) => console.log('[ON_TOAST_MESSAGE]', event.message) },
  { event: CowEvents.ON_EXPIRED_ORDER, handler: (event) => console.log('Order was expired:', event.order) },
]

const { updateListeners } = createCowSwapWidget(container, { params, listeners })

// If you want to change listeners at some point, you can do it like:
updateListeners([
  { event: CowEvents.ON_CANCELLED_ORDER, handler: (event) => console.log('Order was cancelled:', event.order) },
])
```

## Widget updating

You can change all possible widget options on the fly:

```typescript
import { createCowSwapWidget, CowSwapWidgetParams } from '@cowprotocol/widget-lib'

const container = document.getElementById('cowswap-widget')

const params: CowSwapWidgetParams = {
  appCode: 'NAME-OF-YOUR-APP', // Add here the name of your app. e.g. "Pig Swap"
}

const { updateParams } = createCowSwapWidget(container, { params })

// Update the widget
updateParams({
  ...params,
  theme: 'dark', // <- Change theme to dark
  hideNetworkSelector: true, // <- Hide the network selector
})
```

## Widget URL

Most of the widget parameters are controlled via the URL, which means that you can create the URL yourself and embed the
iframe.
An example of URL:

```
https://swap.cow.fi/#/100/swap/WXDAI/GNO?sellAmount=200&theme=dark
```

## Customization

### Sounds

```typescript
import { createCowSwapWidget, CowSwapWidgetParams } from '@cowprotocol/widget-lib'

const container = document.getElementById('cowswap-widget')

const params: CowSwapWidgetParams = {
  sounds: {
    // The sound that will be played when the order is placed
    postOrder: 'https://swap.cow.fi/audio/send-winterTheme.mp3',
    // Nothing will be played when the order is executed
    orderExecuted: null,
    // Since `orderError` is not specified, the default sound will be played
  },
}

createCowSwapWidget(container, { params })
```

### Images

In the example below, we replace the image that is displayed when there are no orders in the limit orders table.  
You can replace any image in the widget in the same way.

```typescript
import { createCowSwapWidget, CowSwapWidgetParams } from '@cowprotocol/widget-lib'

const container = document.getElementById('cowswap-widget')

const params: CowSwapWidgetParams = { images: { emptyOrders: 'https://cow.fi/images/cowamm-illustration-lvr.svg' } }

createCowSwapWidget(container, { params })
```

![Custom image](/img/tutorials/widget-custom-img.png)

