// Code shown on landing pages. Kept here because MDX strips the indentation of
// template literals written inline in JSX.

// EVM quickstart quote. Submission follows the review and UID checks on the page.
export const swap = `const sdk = new TradingSdk(
  {
    chainId: SupportedChainId.SEPOLIA,
    appCode: 'cow-docs-example',
    env: 'staging',
  },
  {},
  adapter, // viem or ethers
)

const quoteResults = await sdk.getQuoteOnly({
  owner,
  receiver: owner,
  kind: OrderKind.SELL,
  sellToken: '0xfff9976782d46cc05630d1f6ebab18b2324d6b14',
  sellTokenDecimals: 18,
  buyToken: '0x0625afb445c3b6b7b929342a04a22599fd5dbb59',
  buyTokenDecimals: 18,
  amount: '120000000000000000',
  env: 'staging',
  slippageBps: 50,
  validTo: Math.floor(Date.now() / 1000) + 1200,
})
console.log(quoteResults.orderToSign)`
