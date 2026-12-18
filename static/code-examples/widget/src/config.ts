import {
  TradeType,
  type CowSwapWidgetParams,
  type CowSwapWidgetPalette,
} from '@cowprotocol/widget-lib'

// Example choices, not library defaults. No partner fee, provider, or Safe bridge.
export const params: CowSwapWidgetParams = {
  appCode: 'cow-docs-widget',
  baseUrl: 'https://swap.cow.fi',
  chainId: 1,
  tradeType: TradeType.SWAP,
  enabledTradeTypes: [TradeType.SWAP],
  standaloneMode: true,
  disableCrossChainSwap: true,
  theme: 'light',
  sell: { asset: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48' }, // Ethereum USDC
  buy: { asset: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2' }, // Ethereum WETH
  // Outer host box; iframe fills it. Keep inner scrolling at this bounded height.
  rootStyle: { width: '100%', maxWidth: '480px', height: '700px', margin: '0 auto' },
}

// Optional configuration examples are compiled but not enabled in the minimal embed.
export const appearance: CowSwapWidgetPalette = {
  baseTheme: 'dark', primary: '#b9a5ff', background: '#141320', paper: '#242137',
  text: '#ffffff', danger: '#ff788e', warning: '#ffd166', alert: '#f6a6ff',
  info: '#8fd7ff', success: '#8ce8b1',
}
export const tokenOptions: Partial<CowSwapWidgetParams> = {
  customTokens: [{
    chainId: 1,
    address: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2',
    name: 'Wrapped Ether',
    symbol: 'WETH',
    decimals: 18,
  }],
  sellTokensFilter: {
    tokens: ['0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'],
    notice: 'USDC sell selection for this example',
  },
  buyTokensFilter: { tokens: ['0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2'] },
  // This BLOCKS USDC -> DAI; it does not allowlist that pair or block DAI -> USDC.
  tokenPairConstraints: [{
    sell: { chainId: 1, address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48' },
    buy: { chainId: 1, address: '0x6B175474E89094C44Da98b954EedeAC495271d0F' },
  }],
  // bps; an application policy, not a default
  slippage: { min: 10, max: 100, defaultValue: 50 },
  sounds: { postOrder: null, orderExecuted: null, orderError: null },
  images: { emptyOrders: null },
}
