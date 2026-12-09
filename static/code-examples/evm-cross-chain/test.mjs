import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import test from 'node:test'
import { Interface, keccak256, solidityPacked, toUtf8Bytes, TypedDataEncoder, Wallet, ZeroAddress, zeroPadValue } from 'ethers'
import { EthersV6Adapter } from '@cowprotocol/sdk-ethers-v6-adapter'
import { AcrossBridgeProvider, BridgeProviderQuoteError, BridgeQuoteErrors, BridgingSdk, assertIsBridgeQuoteAndPost, assertIsQuoteAndPost } from '@cowprotocol/sdk-bridging'
import { COW_PROTOCOL_SETTLEMENT_CONTRACT_ADDRESS, base } from '@cowprotocol/sdk-config'
import { CowShedSdk } from '@cowprotocol/sdk-cow-shed'
import { OrderBookApi, OrderKind } from '@cowprotocol/sdk-order-book'
import { OrderSigningUtils } from '@cowprotocol/sdk-order-signing'
import { TradingSdk } from '@cowprotocol/sdk-trading'
const page = await readFile(new URL(
  '../../../docs/build/advanced/cross-chain-swaps.mdx', import.meta.url,
), 'utf8')
const blocks = [...page.matchAll(/^```javascript\n([\s\S]*?)^```$/gm)].map(([, code]) => code)
assert.equal(blocks.length, 3)

const route = {
  source: 42161,
  destination: 8453,
  weth: '0x82aF49447D8a07e3bd95BD0d56f35241523fBab1',
  sourceUsdc: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831',
  destinationUsdc: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
}
// Public fixture keys. Never fund them.
const wallet = new Wallet('0x' + '01'.padStart(64, '0'))
const previewWallet = new Wallet('0x' + '02'.padStart(64, '0'))

const account = wallet.address
const receiver = '0x00000000000000000000000000000000000000a2'
const previewAccount = previewWallet.address
const spokePool = '0xe35e9842fceaca96570b734083f4a58e8f7c5f2a'
const sourceSettlement = COW_PROTOCOL_SETTLEMENT_CONTRACT_ADDRESS[route.source]
const settlementTx = '0x' + '12'.repeat(32)
const deliveryTx = '0x' + '23'.repeat(32)
const now = 2_000_000_000
const usdcBalance = new Interface(['function balanceOf(address) view returns (uint256)'])

async function run(t, sections, inputs, expose = '') {
  const dir = await mkdtemp(fileURLToPath(new URL('./.bridge-snippet-', import.meta.url)))
  t.after(() => rm(dir, { recursive: true, force: true }))
  globalThis.bridgeFixture = inputs
  t.after(() => { delete globalThis.bridgeFixture })
  const module = join(dir, 'bridge.mjs')
  await writeFile(module, [
    `const { ${Object.keys(inputs).join(', ')} } = globalThis.bridgeFixture`,
    ...sections, expose,
  ].join('\n\n'))
  return import(pathToFileURL(module).href)
}

function fixture(t) {
  const events = []
  const signatures = []
  const provider = {
    getCode: async () => '0x',
    getNetwork: async () => ({ chainId: BigInt(route.source) }),
    async call(tx) {
      assert.equal(tx.to.toLowerCase(), route.sourceUsdc.toLowerCase())
      assert.equal(usdcBalance.decodeFunctionData('balanceOf', tx.data)[0].toLowerCase(), ownerProxy.toLowerCase())
      events.push('owner proxy balance')
      return usdcBalance.encodeFunctionResult('balanceOf', [state.proxyBalance])
    },
    getTransactionReceipt: async hash => {
      assert.equal(hash, settlementTx)
      return state.receipt
    },
  }
  const signer = (wallet, role) => ({
    provider,
    getAddress: async () => wallet.address,
    async signTypedData(domain, types, message) {
      signatures.push({ role, domain, types, message })
      events.push(role + ' signature')
      return wallet.signTypedData(domain, types, message)
    },
    signTransaction() { assert.fail('No transactions may be signed') },
    sendTransaction() { assert.fail('No transactions may be sent') },
  })
  const sourceSigner = signer(wallet, 'wallet')
  const adapter = new EthersV6Adapter({ provider, signer: sourceSigner })
  const quoteSigner = signer(previewWallet, 'preview')
  const cowShed = new CowShedSdk(adapter)
  const ownerProxy = cowShed.getCowShedAccount(route.source, account)
  const previewProxy = cowShed.getCowShedAccount(route.source, previewAccount)
  const state = { status: 'pending', receipt: null, trades: [], order: null, dropPost: false, proxyBalance: 0n, feeRequests: 0 }
  const log = t.mock.method(console, 'log', () => {})
  t.mock.method(Date, 'now', () => (state.clock ?? now) * 1000)
  t.mock.method(globalThis, 'fetch', async (target, init) => {
    const url = new URL(target)
    if (url.hostname === 'app.across.to') {
      assert.equal(init.method, 'GET')
      if (url.pathname === '/api/token-list') return Response.json([
        { address: route.sourceUsdc, chainId: route.source, name: 'USD Coin', symbol: 'USDC', decimals: 6 },
        { address: route.destinationUsdc, chainId: route.destination, name: 'USD Coin', symbol: 'USDC', decimals: 6 },
      ])
      if (url.pathname === '/api/suggested-fees') {
        assert.equal(url.searchParams.get('recipient'), receiver)
        assert.equal(url.searchParams.get('originChainId'), String(route.source))
        assert.equal(url.searchParams.get('destinationChainId'), String(route.destination))
        assert.equal(url.searchParams.get('token'), route.sourceUsdc)
        assert.equal(url.searchParams.get('amount'), '49750000')
        const isRefresh = ++state.feeRequests === 2
        const relayFee = isRefresh && state.refreshFee || 10_000_000_000_000_000n
        const fee = (pct, total) => ({ pct, total })
        const deadline = isRefresh ? state.refreshDeadline : state.previewDeadline
        const total = 49_750_000n * relayFee / 10n ** 18n
        return Response.json({
          totalRelayFee: fee(String(relayFee), String(total)), relayerCapitalFee: fee('4000000000000000', '199000'),
          relayerGasFee: fee('4000000000000000', '199000'), lpFee: fee('2000000000000000', '99500'),
          timestamp: String(now), isAmountTooLow: false, quoteBlock: '42', spokePoolAddress: spokePool,
          exclusiveRelayer: ZeroAddress, exclusivityDeadline: '0', estimatedFillTimeSec: '90',
          fillDeadline: String(deadline ?? now + 7200),
          limits: { minDeposit: '1000000', maxDeposit: '1000000000', maxDepositInstant: '1000000000',
            maxDepositShortDelay: '1000000000', recommendedDepositInstant: '100000000' },
        })
      }
      if (url.pathname === '/api/deposit/status') {
        assert.equal(url.searchParams.get('originChainId'), String(route.source))
        assert.equal(url.searchParams.get('depositId'), '42')
        return Response.json({
          status: state.status, depositTxHash: settlementTx, ...(state.status === 'filled' ? { fillTx: deliveryTx } : {}),
        })
      }
    }
    assert.equal(url.hostname, 'api.cow.fi')
    assert.match(url.pathname, /^\/arbitrum_one\/api\/v[12]\//)
    if (url.pathname.endsWith('/quote')) {
      const request = JSON.parse(init.body)
      assert.equal(request.sellToken.toLowerCase(), route.weth.toLowerCase())
      assert.equal(request.buyToken.toLowerCase(), route.sourceUsdc.toLowerCase())
      assert.equal(request.sellAmountBeforeFee, '20000000000000000')
      return Response.json({
        quote: {
          sellToken: route.weth, buyToken: route.sourceUsdc, receiver: account,
          sellAmount: '19900000000000000', buyAmount: '50000000', feeAmount: '100000000000000',
          kind: 'sell', validTo: request.validTo, appData: request.appData, appDataHash: request.appDataHash,
          partiallyFillable: false, sellTokenBalance: 'erc20', buyTokenBalance: 'erc20',
          signingScheme: 'eip712', gasAmount: '0', gasPrice: '0', sellTokenPrice: '1',
        },
        from: account, expiration: new Date((now + 120) * 1000).toISOString(), id: 11, verified: true,
      })
    }
    if (url.pathname.includes('/app_data/')) {
      const { fullAppData } = JSON.parse(init.body)
      assert.equal(JSON.parse(fullAppData).metadata.hooks.post[0].dappId, 'cow-sdk://bridging/providers/across')
      events.push('appData')
      return Response.json(url.pathname.split('/').at(-1), { status: 201 })
    }
    if (url.pathname.endsWith('/orders') && init.method === 'POST') {
      events.push('POST')
      state.order = JSON.parse(init.body)
      const { orderId } = await OrderSigningUtils.generateOrderId(
        route.source, { ...state.order, appData: state.order.appDataHash },
        { owner: account }, { env: 'prod' },
      )
      state.uid = orderId
      if (state.dropPost) throw new TypeError('lost response')
      return Response.json(state.uid, { status: 201 })
    }
    if (url.pathname.endsWith('/account/' + account + '/orders')) {
      events.push('list owner orders')
      return Response.json([{ uid: state.uid, status: 'open' }])
    }
    if (url.pathname.endsWith('/orders/' + state.uid) && init.method === 'GET') {
      if (state.indexing) return Response.json({ errorType: 'OrderNotFound' }, { status: 404 })
      return Response.json({
        uid: state.uid, fullAppData: state.order.appData,
        status: state.trades.length ? 'fulfilled' : 'open',
      })
    }
    if (url.pathname.endsWith('/trades')) {
      assert.equal(url.searchParams.get('orderUid'), state.uid)
      return Response.json(state.trades)
    }
    assert.fail('Unexpected fixture request ' + url.href)
  })
  const inputs = {
    arbitrumProvider: provider, sourceSigner, baseReceiver: receiver, previewSigner: quoteSigner,
    validTo: now + 300, verifiedDepositId: null,
    window: { confirm: prompt => state.review?.(prompt) ?? true },
  }
  return { adapter, state, quoteSigner, events, signatures, ownerProxy, previewProxy, inputs, log }
}

test('the printed blocks post the checked refreshed Across quote', async t => {
  const { state, events, signatures, ownerProxy, previewProxy, inputs } = fixture(t)
  state.refreshDeadline = now + 7_500
  const { quote, uid } = await run(t, blocks, inputs, 'export { quote, uid }')
  assert.equal(quote.swap.amountsAndCosts.afterSlippage.buyAmount, 49_750_000n)
  assert.equal(quote.bridge.amountsAndCosts.afterSlippage.buyAmount, 49_252_500n)
  assert.equal(quote.bridge.amountsAndCosts.costs.bridgingFee.amountInBuyCurrency, 497_500n)
  assert.equal(quote.swap.tradeParameters.receiver.toLowerCase(), previewProxy.toLowerCase())
  assert.notEqual(ownerProxy.toLowerCase(), previewProxy.toLowerCase())
  assert.deepEqual(events, [
    'preview signature', 'owner proxy balance', 'owner proxy balance', 'wallet signature',
    'wallet signature', 'appData', 'POST',
  ])
  assert.equal(state.feeRequests, 2, 'signing uses one refreshed Across quote')
  const bridgeData = JSON.parse(state.order.appData).metadata.bridging
  assert.equal(JSON.parse(bridgeData.quoteBody).fillDeadline, String(now + 7_500))
  assert.equal(uid, state.uid)
  assert.equal(signatures[1].domain.verifyingContract.toLowerCase(), ownerProxy.toLowerCase())
  assert.equal(signatures[2].domain.verifyingContract.toLowerCase(), sourceSettlement.toLowerCase())
  assert.equal(BigInt(signatures[1].message.deadline), BigInt(now + 300))
  const { domain, types: { EIP712Domain, ...orderTypes }, message } = signatures[2]
  const digest = TypedDataEncoder.hash(domain, orderTypes, message)
  assert.equal(uid, solidityPacked(['bytes32', 'address', 'uint32'], [digest, account, now + 300]))
  assert.equal(state.order.receiver.toLowerCase(), ownerProxy.toLowerCase())
  assert.equal(state.order.validTo, now + 300)
  assert.equal(state.order.appDataHash, message.appData)
  assert.equal(keccak256(toUtf8Bytes(state.order.appData)), message.appData)
  assert.equal(state.order.sellAmount, '20000000000000000')
  assert.equal(state.order.buyAmount, '49750000')
})

for (const [label, changes, error] of [
  ['the audit’s lower minimum and shorter deadline on the second quote', {
    refreshFee: 20_000_000_000_000_000n, refreshDeadline: now + 150,
  }, /Review a new route and deadline/],
  ['a lower minimum alone', {
    refreshFee: 20_000_000_000_000_000n,
  }, /Review a new route and deadline/],
  ['a refresh that shortens the reviewed deadline', {
    refreshDeadline: now + 7_100,
  }, /Review a new route and deadline/],
  ['a refreshed deadline before source expiry', {
    previewDeadline: now + 200, refreshDeadline: now + 250,
  }, /Review a new route and deadline/],
  ['declined review', { review: () => false }, /Swap declined/],
  ['USDC arriving at the owner proxy', { review() { this.proxyBalance = 1n; return true } }, /seller proxy/],
]) {
  test(label + ' stops before any source wallet signature', async t => {
    const { state, inputs, signatures, events } = fixture(t)
    Object.assign(state, changes)
    await assert.rejects(run(t, blocks, inputs), error)
    assert.equal(state.feeRequests, 2)
    assert.deepEqual(signatures.map(({ role }) => role), ['preview'])
    assert.ok(!events.includes('appData'))
    assert.ok(!events.includes('POST'))
  })
}

const tradeEvent = new Interface([
  'event Trade(address indexed owner,address sellToken,address buyToken,uint256 sellAmount,uint256 buyAmount,uint256 feeAmount,bytes orderUid)',
])
const depositEvent = new Interface([
  'event FundsDeposited(bytes32 inputToken,bytes32 outputToken,uint256 inputAmount,uint256 outputAmount,uint256 indexed destinationChainId,uint256 indexed depositId,uint32 quoteTimestamp,uint32 fillDeadline,uint32 exclusivityDeadline,bytes32 indexed depositor,bytes32 recipient,bytes32 exclusiveRelayer,bytes message)',
])
function receipt(record, includeDeposit) {
  const log = (address, payload, index) => ({ address, ...payload, blockNumber: 42, index, transactionHash: settlementTx })
  const logs = [log(sourceSettlement, tradeEvent.encodeEventLog('Trade', [
    account, route.weth, route.sourceUsdc, 20_000_000_000_000_000n, 50_000_000n, 0, record.uid,
  ]), 0)]
  if (includeDeposit) {
    const padded = value => zeroPadValue(value, 32)
    logs.push(log(spokePool, depositEvent.encodeEventLog('FundsDeposited', [
      padded(route.sourceUsdc), padded(route.destinationUsdc), 50_000_000n, 49_500_000n,
      route.destination, 42, now, now + 7200, 0, padded(record.sourceProxy), padded(receiver),
      padded(ZeroAddress), '0x',
    ]), 1))
  }
  return { hash: settlementTx, blockNumber: 42, status: 1, logs }
}
test('a lost POST can be reconciled by owner and UID without another POST', async t => {
  const { state, events, inputs } = fixture(t)
  state.dropPost = true
  await assert.rejects(run(t, blocks, inputs), /lost response/)
  const orderBookApi = new OrderBookApi({ chainId: route.source, env: 'prod', backoffOpts: { numOfAttempts: 1 } })
  const [order] = await orderBookApi.getOrders({ owner: account })
  assert.equal(order.uid, state.uid)
  state.indexing = true
  await assert.rejects(orderBookApi.getOrder(order.uid), error => error.response.status === 404)
  state.indexing = false
  assert.equal((await orderBookApi.getOrder(order.uid)).uid, state.uid)
  assert.equal(events.filter(event => event === 'POST').length, 1)
})

test('the printed tracking block reads the verified deposit and reports the Base fill hash', async t => {
  const { inputs, state, ownerProxy, log } = fixture(t)
  const { uid, sdk, book, across } = await run(t, blocks, inputs, 'export { uid, sdk, book, across }')
  const record = { uid, sourceProxy: ownerProxy }
  state.trades = [{ orderUid: uid, txHash: settlementTx, logIndex: 0 }]
  state.receipt = receipt(record, false)
  const track = (verifiedDepositId = null) => run(t, [blocks.at(-1)], {
    uid, sdk, book, across, source: route.source, env: 'prod', verifiedDepositId,
  })
  await assert.rejects(track(), /Bridging params cannot be derived/)
  state.receipt = receipt(record, true)
  state.status = 'slowFillRequested'
  await track('42')
  assert.equal(log.mock.calls.at(-2).arguments[0].bridgingParams.bridgingId, '42')
  assert.equal(log.mock.calls.at(-1).arguments[0].status, 'executed')
  assert.equal(log.mock.calls.at(-1).arguments[0].fillTxHash, undefined)
  state.status = 'filled'
  await track('42')
  assert.equal(log.mock.calls.at(-1).arguments[0].fillTxHash, deliveryTx)
  state.status = 'refunded'
  assert.equal((await across.getStatus('42', route.source)).status, 'refund')
  await assert.rejects(across.getRefundBridgingTx('42'), /Not implemented/)
})

const relayer = '0x00000000000000000000000000000000000000a4'

function quoteProvider(dappId, { failure, gate, networks = [base], afterFee = 49_700_000n, minimum = 49_200_000n } = {}) {
  const calls = []
  const usd = { chainId: route.source, address: route.sourceUsdc, decimals: 6, symbol: 'USDC', name: 'USD Coin' }
  return {
    calls,
    type: 'ReceiverAccountBridgeProvider',
    info: { dappId, name: dappId, type: 'ReceiverAccountBridgeProvider' },
    async getNetworks() { return networks },
    async getIntermediateTokens() { return [usd] },
    async getQuote(request) {
      calls.push(request)
      if (failure) throw failure
      if (gate) await gate
      const amounts = buyAmount => ({ buyAmount, sellAmount: request.amount })
      return {
        isSell: true, quoteTimestamp: now, expectedFillTimeSeconds: 90,
        fees: { bridgeFee: 25_000n, destinationGasFee: 25_000n },
        amountsAndCosts: {
          beforeFee: amounts(request.amount), afterFee: amounts(afterFee), afterSlippage: amounts(minimum),
          costs: { bridgingFee: { feeBps: 10, amountInSellCurrency: 50_000n, amountInBuyCurrency: 50_000n } },
          slippageBps: 100,
        },
      }
    },
    async getBridgeReceiverOverride() { return relayer },
  }
}

function quoteComparison(t, providers) {
  const { adapter, quoteSigner } = fixture(t)
  const api = new OrderBookApi({
    chainId: route.source, env: 'prod', backoffOpts: { numOfAttempts: 1 },
    limiterOpts: { tokensPerInterval: 100, interval: 'second' },
  })
  const tradingSdk = new TradingSdk({ chainId: route.source, env: 'prod', appCode: 'cross-chain-example' }, { orderBookApi: api }, adapter)
  const sdk = new BridgingSdk({ providers, tradingSdk, cacheConfig: { enabled: false } }, adapter)
  const quoteBridgeRequest = {
    kind: OrderKind.SELL, amount: 20_000_000_000_000_000n,
    account, receiver, signer: adapter.signer, swapSlippageBps: 50,
    sellTokenChainId: route.source, sellTokenAddress: route.weth, sellTokenDecimals: 18,
    buyTokenChainId: route.destination, buyTokenAddress: route.destinationUsdc, buyTokenDecimals: 6,
  }
  const advancedSettings = { quoteSigner, quoteRequest: { validTo: now + 300 } }
  return { sdk, quoteBridgeRequest, advancedSettings }
}

test('single quote uses the first enabled provider in configured order and delegates same-chain quotes', async t => {
  const failure = new Error('Fixture provider has no quote')
  const first = quoteProvider('fixture/first', { failure })
  const second = quoteProvider('fixture/second')
  const { sdk, quoteBridgeRequest, advancedSettings } = quoteComparison(t, [first, second])
  assert.throws(() => new BridgingSdk({ providers: [] }), /At least one bridge provider/)
  sdk.setAvailableProviders([second.info.dappId, first.info.dappId])
  assert.deepEqual(sdk.getAvailableProviders(), [first, second])
  await assert.rejects(sdk.getQuote(quoteBridgeRequest, advancedSettings), error => error === failure)
  assert.equal(second.calls.length, 0)

  sdk.setAvailableProviders([second.info.dappId, 'fixture/missing'])
  assert.deepEqual(sdk.getAvailableProviders(), [second])
  assert.equal(sdk.getProviderByDappId(first.info.dappId), undefined)
  const quoted = await sdk.getQuote(quoteBridgeRequest, advancedSettings)
  assertIsBridgeQuoteAndPost(quoted)
  assert.equal(quoted.bridge.providerInfo.dappId, second.info.dappId)
  assert.equal(typeof quoted.postSwapOrderFromQuote, 'function')

  sdk.setAvailableProviders(['fixture/missing'])
  await assert.rejects(sdk.getQuote(quoteBridgeRequest, advancedSettings), /No provider found/)
  const sameChain = await sdk.getQuote({
    ...quoteBridgeRequest, buyTokenChainId: route.source, buyTokenAddress: route.sourceUsdc,
  }, advancedSettings)
  assertIsQuoteAndPost(sameChain)
  assert.equal(second.calls.length, 1)
  sdk.setAvailableProviders([])
  assert.deepEqual(sdk.getAvailableProviders(), [first, second])
})

test('multi quotes sort successes by destination minimum and report provider failures progressively', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const warning = t.mock.method(console, 'warn', () => {})
  const error = new Error('Fixture quote unavailable')
  const failed = quoteProvider('fixture/failure', { failure: error })
  const lesser = quoteProvider('fixture/lesser')
  const greater = quoteProvider('fixture/greater', { afterFee: 49_500_000n, minimum: 49_400_000n })
  const { sdk, quoteBridgeRequest, advancedSettings } = quoteComparison(t, [failed, lesser, greater])
  const progress = []
  const request = { quoteBridgeRequest, advancedSettings, options: { onQuoteResult(row) {
    progress.push(row)
    if (row.error) throw new Error('Fixture progress renderer failed')
  } } }
  const results = await sdk.getMultiQuotes(request)
  assert.deepEqual(results.map(row => row.providerDappId), [greater.info.dappId, lesser.info.dappId, failed.info.dappId])
  assert.equal(results[0].quote.bridge.amountsAndCosts.afterSlippage.buyAmount, 49_400_000n)
  assert.ok(results[0].quote.bridge.amountsAndCosts.afterFee.buyAmount < results[1].quote.bridge.amountsAndCosts.afterFee.buyAmount)
  assert.deepEqual(results[2], { providerDappId: failed.info.dappId, quote: null, error })
  assert.deepEqual(new Set(progress), new Set(results))
  assert.equal(warning.mock.callCount(), 1)

  const filtered = await sdk.getMultiQuotes({ ...request, providerDappIds: [lesser.info.dappId] })
  assert.deepEqual(filtered.map(row => row.providerDappId), [lesser.info.dappId])
})

function deferred() {
  let resolve
  const promise = new Promise(done => { resolve = done })
  return { promise, resolve }
}

test('best quote reports only improved successes and returns an error row when all providers fail', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const gate = deferred()
  const firstResult = deferred()
  const lower = quoteProvider('fixture/lower')
  const equal = quoteProvider('fixture/equal', { gate: gate.promise })
  const higher = quoteProvider('fixture/higher', { gate: gate.promise, minimum: 49_400_000n })
  const error = new Error('Fixture quote unavailable')
  const failed = quoteProvider('fixture/failure', { failure: error })
  const higherPriorityError = new BridgeProviderQuoteError(BridgeQuoteErrors.SELL_AMOUNT_TOO_SMALL)
  const tooSmall = quoteProvider('fixture/too-small', { failure: higherPriorityError })
  const { sdk, quoteBridgeRequest, advancedSettings } = quoteComparison(t, [lower, equal, higher, failed, tooSmall])
  const updates = []
  const request = { quoteBridgeRequest, advancedSettings, options: { onQuoteResult(row) {
    updates.push(row.providerDappId)
    firstResult.resolve()
  } } }
  const pending = sdk.getBestQuote(request)
  await firstResult.promise
  assert.deepEqual(updates, [lower.info.dappId])
  gate.resolve()
  assert.equal((await pending).providerDappId, higher.info.dappId)
  assert.deepEqual(updates, [lower.info.dappId, higher.info.dappId])
  const allFailed = await sdk.getBestQuote({ ...request, providerDappIds: [failed.info.dappId, tooSmall.info.dappId] })
  assert.deepEqual(allFailed, { providerDappId: tooSmall.info.dappId, quote: null, error: higherPriorityError })
  assert.deepEqual(updates, [lower.info.dappId, higher.info.dappId])
})

test('multi and best distinguish empty selections, disabled providers and skipped networks', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const active = quoteProvider('fixture/active')
  const skipped = quoteProvider('fixture/unsupported', { networks: [] })
  const { sdk, quoteBridgeRequest, advancedSettings } = quoteComparison(t, [active, skipped])
  const requests = []
  const request = { quoteBridgeRequest, advancedSettings, options: { onQuoteResult: row => requests.push(row) } }
  sdk.setAvailableProviders([skipped.info.dappId])
  await assert.rejects(sdk.getMultiQuotes({ ...request, providerDappIds: [active.info.dappId] }), /not found/)
  await assert.rejects(sdk.getBestQuote({ ...request, providerDappIds: ['fixture/missing'] }), /not found/)
  const [skippedRow] = await sdk.getMultiQuotes(request)
  assert.equal(skippedRow.providerDappId, skipped.info.dappId)
  assert.equal(skippedRow.quote, null)
  assert.match(skippedRow.error.message, /request timed out/)
  assert.equal(await sdk.getBestQuote(request), null)
  sdk.setAvailableProviders([])
  assert.deepEqual(await sdk.getMultiQuotes({ ...request, providerDappIds: [] }), [])
  assert.equal(await sdk.getBestQuote({ ...request, providerDappIds: [] }), null)
  sdk.setAvailableProviders(['fixture/missing'])
  assert.deepEqual(await sdk.getMultiQuotes(request), [])
  assert.equal(await sdk.getBestQuote(request), null)
  const sameChain = { ...request, quoteBridgeRequest: { ...quoteBridgeRequest, buyTokenChainId: route.source } }
  await assert.rejects(sdk.getMultiQuotes(sameChain), /only for cross-chain/)
  await assert.rejects(sdk.getBestQuote(sameChain), /only for cross-chain/)
  assert.deepEqual(requests, [])
  assert.deepEqual(active.calls, [])
  assert.deepEqual(skipped.calls, [])
})

test('quote timers distinguish provider timeout, total cutoff and late callback', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const gate = deferred()
  const progress = deferred()
  const slow = quoteProvider('fixture/slow', { gate: gate.promise })
  const { sdk, quoteBridgeRequest, advancedSettings } = quoteComparison(t, [slow])
  const warning = t.mock.method(console, 'warn', () => {})
  const request = { quoteBridgeRequest, advancedSettings }
  const nextTurn = () => new Promise(resolve => setImmediate(resolve))
  const providerTimeout = sdk.getBestQuote(request)
  await nextTurn()
  t.mock.timers.tick(20_000)
  assert.match((await providerTimeout).error.message, /timeout after 20000ms/)

  const totalCutoff = sdk.getMultiQuotes({
    ...request, options: { totalTimeout: 10, providerTimeout: 40, onQuoteResult: row => progress.resolve(row) },
  })
  await nextTurn()
  t.mock.timers.tick(10)
  const returned = await totalCutoff
  const snapshot = [...returned]
  assert.equal(snapshot[0].quote, null)
  assert.match(snapshot[0].error.message, /request timed out/)
  assert.equal(warning.mock.callCount(), 1)
  gate.resolve()
  const late = await progress.promise
  assert.equal(late.quote.bridge.providerInfo.dappId, slow.info.dappId)
  assert.equal(returned[0], late)
  assert.equal(snapshot[0].quote, null)

  // A stalled network lookup never starts its provider quote timer.
  slow.getNetworks = () => deferred().promise
  let finished = false
  const bestCutoff = sdk.getBestQuote(request).then(row => {
    finished = true
    return row
  })
  const quotesBeforeDiscovery = slow.calls.length
  t.mock.timers.tick(39_999)
  await nextTurn()
  assert.equal(finished, false)
  t.mock.timers.tick(1)
  assert.equal(await bestCutoff, null)
  assert.equal(warning.mock.callCount(), 2)
  assert.equal(slow.calls.length, quotesBeforeDiscovery)
})
