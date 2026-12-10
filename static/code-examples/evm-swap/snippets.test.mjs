import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { test } from 'node:test'
import { OrderBookApi } from '@cowprotocol/sdk-order-book'
import { OrderSigningUtils } from '@cowprotocol/sdk-order-signing'
import {
  AbiCoder, Interface, JsonRpcProvider, JsonRpcSigner,
  Wallet, id, zeroPadValue, keccak256, toUtf8Bytes,
} from 'ethers'

const chainId = 11155111
const env = 'staging'
const rpcUrl = 'https://sepolia.invalid'
const sellToken = '0xfff9976782d46cc05630d1f6ebab18b2324d6b14'
const buyToken = '0x0625afb445c3b6b7b929342a04a22599fd5dbb59'
const relayer = '0xC7242d167563352E2BCA4d71C043fbe542DB8FB2'
const settlement = '0xf553d092b50bdcbddeD1A99aF2cA29FBE5E2CB13'
const amount = 120_000_000_000_000_000n
const txHash = '0x' + 'ab'.repeat(32)

async function snippets(relativePath) {
  const page = await readFile(new URL('../../../docs/' + relativePath, import.meta.url), 'utf8')
  return [...page.matchAll(/^```javascript\n([\s\S]*?)^```$/gm)].map(([, code]) => code)
}
const swap = await snippets('cow-protocol/integrate/sdk.mdx')
const tracking = await snippets('build/guides/track-an-order.mdx')
assert.equal(swap.length, 4)
assert.equal(tracking.length, 2)

async function run(t, blocks, inputs) {
  const dir = await mkdtemp(fileURLToPath(new URL('./.evm-snippet-', import.meta.url)))
  t.after(() => rm(dir, { recursive: true, force: true }))
  globalThis.evmFixture = inputs
  t.after(() => { delete globalThis.evmFixture })
  const module = join(dir, 'example.mjs')
  await writeFile(module, [
    `const { ${Object.keys(inputs).join(', ')} } = globalThis.evmFixture`,
    ...blocks,
  ].join('\n\n'))
  return import(pathToFileURL(module).href)
}

function swapFixture(t, { prompts = [true, true], drop = false } = {}) {
  const wallet = Wallet.createRandom()
  const ownerAddress = wallet.address
  const token = new Interface(['function approve(address,uint256) returns (bool)'])
  const events = [], quotes = [], posts = []
  let reviewed
  const connectedWalletProvider = {
    async request({ method, params }) {
      if (method === 'eth_chainId') return '0xaa36a7'
      if (method === 'eth_accounts') return [ownerAddress]
      assert.equal(method, 'eth_signTypedData_v4')
      events.push('signature')
      const { domain, types, message } = JSON.parse(params[1])
      delete types.EIP712Domain
      assert.equal(domain.verifyingContract, settlement.toLowerCase())
      assert.equal(message.validTo, String(quotes[1].validTo))
      assert.equal(message.sellToken.toLowerCase(), sellToken)
      assert.equal(message.buyToken.toLowerCase(), buyToken)
      assert.equal(message.receiver, ownerAddress.toLowerCase())
      for (const field of ['sellAmount', 'buyAmount', 'feeAmount', 'validTo']) {
        assert.equal(message[field], String(reviewed[field]), field)
      }
      return wallet.signTypedData(domain, types, message)
    },
  }
  let confirmed = 0
  const window = {
    confirm() {
      events.push(confirmed === 0 ? 'approval consent' : 'swap consent')
      return prompts[confirmed++]
    },
  }
  t.mock.method(console, 'log', (order, expiry) => {
    if (order?.sellAmount && expiry) reviewed = order
  })
  t.mock.method(JsonRpcSigner.prototype, 'sendTransaction', async transaction => {
    events.push('approval')
    assert.equal(transaction.to.toLowerCase(), sellToken)
    const call = token.parseTransaction(transaction)
    assert.equal(call.name, 'approve')
    assert.equal(call.args[0].toLowerCase(), relayer.toLowerCase())
    assert.equal(call.args[1], amount)
    return { hash: txHash }
  })
  t.mock.method(JsonRpcProvider.prototype, 'waitForTransaction', async (hash, confirms) => {
    assert.deepEqual([hash, confirms], [txHash, 2])
    events.push('receipt')
    return { status: 1 }
  })
  let submittedUid
  t.mock.method(globalThis, 'fetch', async (target, request) => {
    const url = new URL(target)
    assert.equal(url.origin, 'https://barn.api.cow.fi')
    if (url.pathname.endsWith('/quote')) {
      events.push('quote')
      const body = JSON.parse(request.body)
      assert.equal(body.from.toLowerCase(), ownerAddress.toLowerCase())
      assert.equal(body.sellAmountBeforeFee, String(amount))
      if (quotes.length === 0) assert.equal(body.validFor, 1200)
      quotes.push(body)
      return Response.json({
        id: 1, from: ownerAddress, verified: true,
        expiration: new Date(Date.now() + 60_000).toISOString(),
        quote: {
          ...body, receiver: ownerAddress, sellAmount: '119000000000000000',
          validTo: body.validTo ?? Math.floor(Date.now() / 1000) + body.validFor,
          feeAmount: '1000000000000000', buyAmount: '30000000000000000000',
          partiallyFillable: false, sellTokenBalance: 'erc20', buyTokenBalance: 'erc20',
        },
      })
    }
    if (url.pathname.includes('/app_data/')) {
      events.push('appData')
      return Response.json(null)
    }
    if (url.pathname.endsWith('/orders') && request.method === 'POST') {
      events.push('POST')
      const order = JSON.parse(request.body)
      posts.push(order)
      assert.equal(keccak256(toUtf8Bytes(order.appData)), order.appDataHash)
      const { orderId } = await OrderSigningUtils.generateOrderId(
        chainId, { ...order, appData: order.appDataHash }, { owner: ownerAddress }, { env },
      )
      submittedUid = orderId
      assert.equal(order.validTo, quotes[1].validTo)
      if (drop) throw Error('Dropped POST response')
      return Response.json(orderId)
    }
    assert.equal(request.method, 'GET')
    if (url.pathname.toLowerCase().endsWith('/account/' + ownerAddress.toLowerCase() + '/orders')) {
      events.push('list owner orders')
      return Response.json([{ uid: submittedUid, status: 'open' }])
    }
    assert.ok(url.pathname.endsWith('/orders/' + submittedUid), url.href)
    events.push('getOrder')
    return Response.json({ uid: submittedUid, status: 'open' })
  })
  return { inputs: { ownerAddress, sepoliaRpcUrl: rpcUrl, connectedWalletProvider, window }, events, quotes, posts }
}

test('the SDK blocks preview, approve the exact budget, sign the reviewed quote and read its UID', async t => {
  const fixture = swapFixture(t)
  await run(t, swap, fixture.inputs)
  assert.deepEqual(fixture.events, [
    'quote', 'approval consent', 'approval', 'receipt', 'quote', 'swap consent',
    'appData', 'signature', 'POST', 'getOrder',
  ])
  assert.equal(fixture.posts.length, 1)
})

for (const [label, prompts, events, error] of [
  ['approval', [false], ['quote', 'approval consent'], /Approval declined/],
  ['swap', [true, false], ['quote', 'approval consent', 'approval', 'receipt', 'quote', 'swap consent'], /Swap declined/],
]) {
  test('declining the ' + label + ' stops before order signing or POST', async t => {
    const fixture = swapFixture(t, { prompts })
    await assert.rejects(run(t, swap, fixture.inputs), error)
    assert.deepEqual(fixture.events, events)
  })
}

test('an uncertain submission can be looked up by owner with one POST', async t => {
  const fixture = swapFixture(t, { drop: true })
  await assert.rejects(run(t, swap, fixture.inputs), /Dropped POST response/)
  const book = new OrderBookApi({ chainId, env })
  const [order] = await book.getOrders({ owner: fixture.inputs.ownerAddress })
  assert.match(order.uid, /^0x[0-9a-f]{112}$/i)
  assert.deepEqual(fixture.events.slice(-3), ['signature', 'POST', 'list owner orders'])
  assert.equal(fixture.posts.length, 1)
})

const owner = '0x' + 'ab'.repeat(20)
const uid = '0x' + '00'.repeat(32) + owner.slice(2) + '12345678'
const tradeSignature = 'Trade(address,address,address,uint256,uint256,uint256,bytes)'
function trackingFixture(t, {
  count = 1, status = 'fulfilled', indexedSettlement = settlement, changeLog = log => log,
  executedSellAmount = String(20 * count),
} = {}) {
  const abi = AbiCoder.defaultAbiCoder()
  const logs = Array.from({ length: count }, (_, index) => changeLog({
    address: settlement, index,
    topics: [id(tradeSignature), zeroPadValue(owner, 32)],
    data: abi.encode(
      ['address', 'address', 'uint256', 'uint256', 'uint256', 'bytes'],
      [sellToken, buyToken, 20, 10, 0, uid],
    ),
  }))
  const fills = Array.from({ length: count }, (_, index) => ({
    orderUid: uid, owner, txHash, blockNumber: 300, logIndex: index,
    sellToken, buyToken, sellAmount: '20', buyAmount: '10',
  }))
  const offsets = []
  const log = t.mock.method(console, 'log', () => {})
  t.mock.method(JsonRpcProvider.prototype, 'getNetwork', async () => ({ chainId: BigInt(chainId) }))
  const wait = t.mock.method(JsonRpcProvider.prototype, 'waitForTransaction', async (...args) => {
    assert.deepEqual(args, [txHash, 2, 120_000])
    return { hash: txHash, status: 1, blockNumber: 300, logs }
  })
  t.mock.method(globalThis, 'fetch', async (target, request) => {
    const url = new URL(target)
    assert.equal(request.method, 'GET')
    assert.equal(url.origin, 'https://barn.api.cow.fi')
    if (url.pathname.endsWith('/orders/' + uid)) return Response.json({
      uid, settlementContract: indexedSettlement, status, sellToken, buyToken,
      executedSellAmount, executedBuyAmount: String(count * 10),
    })
    assert.ok(url.pathname.endsWith('/trades'))
    assert.equal(url.searchParams.get('orderUid'), uid)
    assert.equal(url.searchParams.get('limit'), '100')
    const offset = Number(url.searchParams.get('offset'))
    offsets.push(offset)
    return Response.json(fills.slice(offset, offset + 100))
  })
  return { log, wait, offsets, inputs: { rpcUrl, saved: { chainId, environment: env, uid } } }
}

test('tracking paginates exact deployed Trade events, including fills in a shared receipt', async t => {
  const fixture = trackingFixture(t, { count: 101 })
  await run(t, tracking, fixture.inputs)
  assert.deepEqual(fixture.offsets, [0, 100])
  assert.deepEqual(fixture.log.mock.calls.at(-1).arguments, [{ fills: 101, sold: 2020n, bought: 1010n }])
})

test('expiry without fills is valid', async t => {
  const fixture = trackingFixture(t, { count: 0, status: 'expired' })
  await run(t, tracking, fixture.inputs)
  assert.equal(fixture.wait.mock.callCount(), 0)
  assert.deepEqual(fixture.log.mock.calls.at(-1).arguments, [{ fills: 0, sold: 0n, bought: 0n }])
})

for (const [label, options, error] of [
  ['deployment', { indexedSettlement: owner }, /matching terminal order/],
  ['contract', { changeLog: log => ({ ...log, address: owner }) }, /Unconfirmed settlement/],
  ['topic', { changeLog: log => ({ ...log, topics: [id(tradeSignature.replace('uint256', 'uint128')), log.topics[1]] }) }, /Trade mismatch/],
  ['totals', { executedSellAmount: '21' }, /Incomplete totals/],
]) {
  test('tracking rejects inconsistent ' + label, async t => {
    const fixture = trackingFixture(t, options)
    await assert.rejects(run(t, tracking, fixture.inputs), error)
  })
}
