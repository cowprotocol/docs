---
title: "Build a Hook dApp"
description: "Build a Hook dApp that adds an action before or after a swap in CoW Swap."
sidebar_position: 5
---

# Build a Hook dApp

A Hook dApp lets a trader add a contract call before or after a swap. CoW Swap embeds the app in an [iframe](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/iframe).

<span id="what-are-cow-hooks" />
<span id="technical-specification" />

For background, see [CoW Hooks](/cow-protocol/concepts/order-types/cow-hooks) and the [technical specification](/cow-protocol/reference/core/intents/hooks).

## How to develop CoW Hook dApps

Use [`@cowprotocol/hook-dapp-lib`](https://www.npmjs.com/package/@cowprotocol/hook-dapp-lib) to exchange [messages](https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage) with CoW Swap.

### Install

In an empty directory with Node.js 24, install the hook library and Vite. The example uses the library's iframe context and its `addHook` and `editHook` actions. [Library entry point](https://github.com/cowprotocol/cowswap/blob/d87fa6ad7445051a1c7d5e98b0130a5920c81306/libs/hook-dapp-lib/src/initCoWHookDapp.ts)

```bash
npm init -y
npm install --save-exact @cowprotocol/hook-dapp-lib@2.2.14
npm install --save-dev --save-exact vite@8.1.4
```

### Quick start

Create `index.html` at the root of that directory. Its module entry lets Vite compile TypeScript and resolve the library import.

```html
<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><title>COW balance hook</title></head>
  <body>
    <button id="actionButton" type="button" disabled>Add or edit hook</button>
    <p id="status" role="status">Waiting for CoW Swap.</p>
    <script type="module" src="/main.ts"></script>
  </body>
</html>
```

Create `main.ts` next to it. This example constructs a read-only call to the Ethereum mainnet COW token's `balanceOf(account)`. The token returns a balance when the hook executes. The example does not compare it with a minimum or enforce a swap condition.

```typescript
import { initCoWHookDapp, type HookDappContext } from '@cowprotocol/hook-dapp-lib'

const button = document.querySelector<HTMLButtonElement>('#actionButton')!
const status = document.querySelector<HTMLElement>('#status')!
const cowToken = '0xdef1ca1fb7fbcdc777520aa7f396b4e015f497ab'
let context: HookDappContext | undefined

const { actions } = initCoWHookDapp({
  onContext(next) {
    context = next
    button.disabled = next.chainId !== 1 || next.isSmartContract === true ||
      !/^0x[0-9a-f]{40}$/i.test(next.account ?? '')
    button.textContent = next.hookToEdit ? 'Update hook' : 'Add hook'
    status.textContent = button.disabled
      ? 'Select an Ethereum mainnet EOA in CoW Swap.'
      : 'Ready to add the balance call to the order.'
  },
})

button.addEventListener('click', () => {
  if (button.disabled || !context?.account) return
  const hook = {
    target: cowToken,
    callData: '0x70a08231' + context.account.slice(2).padStart(64, '0'),
    gasLimit: '40000',
  }
  if (context.hookToEdit) {
    actions.editHook({ ...context.hookToEdit, hook })
  } else {
    actions.addHook({ hook })
  }
})
```

Run `npx vite` and open the local address it prints. The standalone page shows **Waiting for CoW Swap** with a disabled button. The host supplies the chain and account when it embeds the app. Run `npx vite build` to generate the static site in `dist/`. For a custom-hook integration, save the [manifest](#manifest) as `public/manifest.json` before building. Serve `dist/` at your HTTPS app origin. Serve its `/manifest.json` with `Content-Type: application/json` and allow the CoW Swap origin to read it with CORS (for production, `Access-Control-Allow-Origin: https://swap.cow.fi`). Allow CoW Swap to frame the app.

:::note

In the CoW Swap settings, turn on **Enable Hooks** to open the hook selector when the selected trade supports hooks. [CoW Swap settings](https://github.com/cowprotocol/cowswap/blob/d87fa6ad7445051a1c7d5e98b0130a5920c81306/apps/cowswap-frontend/src/modules/tradeWidgetAddons/containers/SettingsDropdown/SettingsDropdown.container.tsx#L119-L135)

:::

<figure>
  <img alt="Pre- and post-hook actions in the swap form" src="/img/tutorials/hooks-store.png" width="300" />
  <img alt="Hook selector with available apps" src="/img/tutorials/hooks-store-list.png" width="300" />
  <figcaption>Open the hook selector from the swap form to choose an app, such as the GNO claim hook, or build your own contract call.</figcaption>
</figure>

In **Add Pre-Hook Action → My Custom Hooks**, enter the app’s base URL. In the CoW Swap tab’s Network panel, verify the manifest request succeeds from that origin, returns JSON with the expected CORS header, and the form shows your app name. A direct visit to the manifest only checks reachability. The loader checks the media type before it parses the manifest. [Pinned custom dApp loader](https://github.com/cowprotocol/cowswap/blob/d87fa6ad7445051a1c7d5e98b0130a5920c81306/apps/cowswap-frontend/src/modules/hooksStore/pure/AddCustomHookForm/CustomDappLoader/index.tsx#L76-L106)

<figure>
  <img alt="My Custom Hooks tab with an app URL field" src="/img/tutorials/hooks-store-custom-hooks.png" width="300" />
  <figcaption>Enter your app URL in My Custom Hooks.</figcaption>
</figure>

In the embedded app, select an Ethereum mainnet EOA, add the hook, then reopen it in edit mode to update the same entry. Inspect the target and calldata in the draft order before signing.

### Types specification

```typescript
import { initCoWHookDapp, CoWHookDappActions, HookDappContext } from '@cowprotocol/hook-dapp-lib'

// context: HookDappContext
// actions: CoWHookDappActions
// provider: EIP-1193
const { actions, provider } = initCoWHookDapp({ onContext(context: HookDappContext) {} })
```

---

#### `HookDappContext`

| Parameter         | Type                          | Optional | Description                                                                                                                                                                                                                                      |
| ----------------- | ----------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `chainId`         | `number`                      | false    | Current chainId in CoW Swap.                                                                                                                                                                                                                     |
| `account`         | `string`                      | true     | The user's account address. If not set, the wallet is not connected yet.                                                                                                                                                                         |
| `orderParams`     | `HookDappOrderParams \| null` | false    | The parameters for the order. If value is `null`, the order is not ready yet. See [HookDappOrderParams](https://github.com/cowprotocol/cowswap/blob/develop/libs/hook-dapp-lib/src/types.ts#L29) for more details.                               |
| `hookToEdit`      | `CowHookDetails`              | true     | CoW Swap supports editing hooks that have been created already. If the parameter is set, then it's in edit mode. See [CowHookDetails](https://github.com/cowprotocol/cowswap/blob/develop/libs/hook-dapp-lib/src/types.ts#L18) for more details. |
| `isSmartContract` | `boolean \| undefined`        | true     | Whether the account is a smart contract. `undefined` if unknown.                                                                                                                                                                                 |
| `isPreHook`       | `boolean`                     | false    | Indicates the position of the hook.                                                                                                                                                                                                              |

---

#### `CoWHookDappActions`

| Parameter                    | Type                                   | Description                                                         |
| ---------------------------- | -------------------------------------- | ------------------------------------------------------------------- |
| `addHook`                    | `(payload: CowHookCreation) => void`   | The callback should be executed once the hook is ready to be added. |
| `editHook`                   | `(payload: CowHookToEdit) => void`    | Call with the existing hook’s `uuid` and the updated hook. The updated hook does not need a `dappId`.      |
| `setSellToken / setBuyToken` | `(token: { address: string }) => void` | Optionally you can change the asset for sell/buy.                   |

### Manifest

As stated at the beginning of this document, in the CoW Swap interface you can add your application as a custom application.  
Use your own app name, identifier, HTTPS website and icon URL. This example ID is Keccak-256 of the UTF-8 text `COW balance hook`, written without the leading `0x`. Keep your ID stable so orders can reopen the app that created their hook.

```json
{
  "cow_hook_dapp": {
    "id": "a8fd5f66928c9471907a627bf5ea250a7666eeb95b43b7af37d4313d8726fec8",
    "name": "COW balance hook",
    "descriptionShort": "Read your COW balance before a swap",
    "description": "Add an Ethereum mainnet COW balanceOf call for your account.",
    "version": "0.0.1",
    "website": "https://your-cow-hook.dapp",
    "image": "https://your-cow-hook.dapp/logo.png",
    "conditions": {
      "position": "pre",
      "walletCompatibility": ["EOA"],
      "supportedNetworks": [1]
    }
  }
}
```

| Parameter                        | Type                            | Description                                                                                                                                                                                                            |
| -------------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                             | `string`                        | 32-byte application identifier encoded as 64 hexadecimal characters without `0x`. This value is used to match hooks in an order with the dApp that generated the hook.                                                                   |
| `name`                           | `string`                        | The name of the Hook Dapp.                                                                                                                                                                                             |
| `descriptionShort`               | `string`                        | A short description.                                                                                                                                                                                                   |
| `description`                    | `string`                        | A full, detailed description of the Hook Dapp.                                                                                                                                                                         |
| `version`                        | `string`                        | The version number of the Hook Dapp, typically following semantic versioning.                                                                                                                                          |
| `website`                        | `string` (URL)                  | The URL link to the Hook Dapp's official website.                                                                                                                                                                      |
| `image`                          | `string` (URL)                  | The URL link to the Hook Dapp's logo or representative image.                                                                                                                                                          |
| `conditions.position`            | `pre \| post`                   | Specifies the execution position of the hook, `pre` or `post`. If not set, then the Hook Dapp supports both positions.                                                                                                 |
| `conditions.walletCompatibility` | `HookDappWalletCompatibility[]` | Indicates whether the Hook Dapp supports smart contract wallets or EOAs.                                                                                                                                               |
| `conditions.supportedNetworks`   | `array` of `integers`           | List of supported network IDs (e.g., `1` for Ethereum mainnet, `100` for Gnosis chain, `42161` for Arbitrum, `8453` for Base). If not set, then the Hook Dapp will be available for any network supported by CoW Swap. |

## Advanced Hook dApps

For more complex scenarios, such as transferring the buy amount to another smart-contract or other smart-contract related actions, you will probably need CoW Shed:

- [CoW Shed](https://github.com/cowdao-grants/cow-shed)
- [Permit, Swap & Bridge CoW Hook example](https://v1.docs.cow.fi/overview/cow-hooks/cow-hooks-example/permit-swap-and-bridge-cow-hook)
