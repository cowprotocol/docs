import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import readline from 'node:readline/promises'
import { test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import {
  FeeData, FetchRequest, Interface, JsonRpcProvider, MaxUint256,
  Transaction, TransactionResponse, TypedDataEncoder, Wallet, ZeroAddress,
} from 'ethers'

const page = await readFile(new URL(
  '../../../docs/build/guides/cancel-or-replace.mdx', import.meta.url,
), 'utf8')
const vector = JSON.parse(await readFile(
  new URL('../evm-cancel/vectors.json', import.meta.url), 'utf8',
))
const [setup, offchain, onchain] = page.split(
  /^### Review the orders$|^## On-chain: invalidate the authorization$/gm,
)
function snippets(section) {
  return [...section.matchAll(/^```javascript\r?\n([\s\S]*?)^```[ \t]*\r?$/gm)]
    .map(([, code]) => code.trimEnd())
}
const shared = snippets(setup)
const cancel = snippets(offchain)
const invalidate = snippets(onchain)
assert.deepEqual([shared.length, cancel.length, invalidate.length], [2, 3, 2])

const { domain, owner, order, batchDigest, signature } = vector
const { uid } = order
const settlement = domain.verifyingContract
const api = 'https://barn.api.cow.fi/sepolia/api/v1/orders'
const blockHash = '0x' + 'ab'.repeat(32)
const abi = new Interface([
  'function invalidateOrder(bytes orderUid)',
  'function filledAmount(bytes orderUid) view returns (uint256)',
])

async function arrange(t, {
  mode = 'cancel', answer = 'y', lookedUp = order, response, marker = MaxUint256,
  receiptStatus = '0x1',
} = {}) {
  const dir = await mkdtemp(fileURLToPath(new URL('./.cancel-snippets-', import.meta.url)))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const module = join(dir, 'cancel.mjs')
  await writeFile(module, [...shared, ...(mode === 'cancel' ? cancel : invalidate)].join('\n\n'))
  const env = {
    RPC_URL: 'https://sepolia-rpc.invalid',
    TEST_PRIVATE_KEY: '0x' + '01'.padStart(64, '0'), // Public fixture. Never fund.
    ORDER_UIDS: uid,
  }
  for (const [name, value] of Object.entries(env)) {
    const original = process.env[name]
    t.after(() => {
      if (original === undefined) delete process.env[name]
      else process.env[name] = original
    })
    process.env[name] = value
  }

  const logs = []
  t.mock.method(console, 'log', (...args) => logs.push(args))
  const review = t.mock.method(readline, 'createInterface', () => ({
    question: async () => answer,
    close() {},
  }))
  const signOrder = Wallet.prototype.signTypedData
  const signTyped = t.mock.method(Wallet.prototype, 'signTypedData', async function (d, types, data) {
    assert.equal(review.mock.callCount(), 1)
    assert.equal(answer, 'y')
    assert.deepEqual(d, domain)
    assert.equal(TypedDataEncoder.hash(d, types, data), batchDigest)
    const produced = await signOrder.call(this, d, types, data)
    assert.equal(produced, signature)
    return produced
  })
  const fetch = t.mock.method(globalThis, 'fetch', async (url, request) => {
    if (url === `${api}/${uid}`) {
      assert.equal(request?.method ?? 'GET', 'GET')
      return Response.json(lookedUp)
    }
    assert.equal(url, api)
    assert.equal(request.method, 'DELETE')
    assert.equal(request.redirect, 'error')
    assert(request.signal instanceof AbortSignal)
    assert.deepEqual(logs.at(-1), ['Cancellation attempted for UIDs:', [uid]])
    assert.deepEqual(JSON.parse(request.body), {
      orderUids: [uid], signature, signingScheme: 'eip712',
    })
    return response ? response() : Response.json('Cancelled')
  })

  let sent
  t.mock.method(FetchRequest.prototype, 'send', () => { throw Error('Network access is blocked') })
  t.mock.method(JsonRpcProvider.prototype, 'getFeeData', async () => new FeeData(1_000_000_000n))
  function rpc({ method, params }) {
    switch (method) {
      case 'eth_chainId': return '0xaa36a7'
      case 'eth_getTransactionCount': return '0x3'
      case 'eth_estimateGas': return '0xc350'
      case 'eth_blockNumber': return '0x11'
      case 'eth_sendRawTransaction': {
        assert.equal(sent, undefined, 'Broadcast once')
        sent = Transaction.from(params[0])
        assert.equal(sent.chainId, BigInt(domain.chainId))
        assert.equal(sent.from, owner)
        assert.equal(sent.to, settlement)
        assert.equal(sent.data, abi.encodeFunctionData('invalidateOrder', [uid]))
        assert.deepEqual(logs.at(-1), [
          'Before broadcast:', { hash: sent.hash, nonce: 3 },
        ])
        return sent.hash
      }
      case 'eth_getTransactionReceipt':
        assert.equal(params[0], sent.hash)
        return {
          to: sent.to, from: sent.from, transactionHash: sent.hash,
          blockHash, blockNumber: '0x10', transactionIndex: '0x0',
          status: receiptStatus, gasUsed: '0xc350', cumulativeGasUsed: '0xc350',
          effectiveGasPrice: '0x3b9aca00', logs: [],
        }
      case 'eth_call':
        assert.equal(params[0].to.toLowerCase(), settlement.toLowerCase())
        assert.equal(params[0].data, abi.encodeFunctionData('filledAmount', [uid]))
        assert.equal(params[1], 'latest')
        return abi.encodeFunctionResult('filledAmount', [marker])
      default: throw Error(`Unexpected RPC method ${method}`)
    }
  }
  const rpcSend = t.mock.method(JsonRpcProvider.prototype, '_send', async payload =>
    (Array.isArray(payload) ? payload : [payload]).map(request =>
      ({ id: request.id, jsonrpc: '2.0', result: rpc(request) })))
  return {
    run: () => import(pathToFileURL(module).href), logs, fetch, signTyped, review,
    rpcMethods: () => rpcSend.mock.calls.flatMap(({ arguments: [requests] }) =>
      [requests].flat().map(request => request.method)),
  }
}

test('reads and reviews the order, signs the SDK vector and sends one DELETE', async t => {
  const example = await arrange(t)
  await example.run()
  assert.equal(example.fetch.mock.callCount(), 2)
  assert.equal(example.signTyped.mock.callCount(), 1)
  assert.deepEqual(example.logs[0], [{
    uid, owner, status: 'open', executedSellAmount: order.executedSellAmount,
    executedBuyAmount: order.executedBuyAmount,
  }])
  assert.match(example.logs.at(-1)[0], /acknowledged/)
})

test('an API owner mismatch stops before consent, signing or DELETE', async t => {
  const example = await arrange(t, { lookedUp: { ...order, owner: ZeroAddress } })
  await assert.rejects(example.run, /owner does not match/)
  assert.equal(example.review.mock.callCount(), 0)
  assert.equal(example.signTyped.mock.callCount(), 0)
  assert.equal(example.fetch.mock.callCount(), 1)
})

test('declining the cancellation stops before signing or DELETE', async t => {
  const example = await arrange(t, { answer: 'n' })
  await assert.rejects(example.run, /Declined/)
  assert.equal(example.signTyped.mock.callCount(), 0)
  assert.equal(example.fetch.mock.callCount(), 1)
})

for (const [name, response, message] of [
  ['structured 4xx', () => Response.json({ errorType: 'WrongOwner' }, { status: 401 }),
    /rejected: HTTP 401 WrongOwner/],
  ['5xx', () => Response.json({ errorType: 'InternalError' }, { status: 503 }),
    /outcome unknown/],
  ['unreadable rejection', () => new Response('unreadable', { status: 400 }),
    /outcome unknown/],
  ['HTML 200', () => new Response('<html>OK</html>', {
    status: 200, headers: { 'Content-Type': 'text/html' },
  }), /outcome unknown/],
  ['unexpected JSON 200', () => Response.json({ status: 'Cancelled' }),
    /outcome unknown/],
  ['lost response', () => { throw new DOMException('Lost response', 'TimeoutError') },
    /outcome unknown/],
]) {
  test(`classifies ${name} after one DELETE attempt`, async t => {
    const example = await arrange(t, { response })
    await assert.rejects(example.run, message)
    assert.equal(example.fetch.mock.callCount(), 2)
  })
}

test('broadcasts the logged transaction and checks the latest marker', async t => {
  const example = await arrange(t, { mode: 'invalidate' })
  const wait = t.mock.method(TransactionResponse.prototype, 'wait')
  await example.run()
  assert.deepEqual(wait.mock.calls.map(call => call.arguments), [[2, 120_000]])
  assert.equal(example.fetch.mock.callCount(), 0)
  assert.deepEqual(example.logs.at(-1), ['Invalidation confirmed at block', 16])
})

test('an invalidation with a missing marker fails verification', async t => {
  const example = await arrange(t, { mode: 'invalidate', marker: 0n })
  await assert.rejects(example.run, /Invalidation marker missing/)
  assert(example.rpcMethods().includes('eth_call'))
})

test('a reverted invalidation stops before reading the marker', async t => {
  const example = await arrange(t, { mode: 'invalidate', receiptStatus: '0x0' })
  await assert.rejects(example.run, /transaction execution reverted/)
  assert(!example.rpcMethods().includes('eth_call'))
})
