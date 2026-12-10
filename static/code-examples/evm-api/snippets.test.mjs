import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import readline from 'node:readline/promises'
import { test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { FeeData, FetchRequest, Interface, JsonRpcProvider, Transaction, Wallet } from 'ethers'

const page = await readFile(new URL('../../../docs/cow-protocol/integrate/api.mdx', import.meta.url), 'utf8')
const snippets = [...page.matchAll(/^```(?:js|javascript)[ \t]*\r?\n([\s\S]*?)^```[ \t]*\r?$/gm)]
assert.equal(snippets.length, 6, 'Run all six JavaScript blocks from the quickstart')
const program = snippets.map(([, code]) => code.trimEnd()).join('\n\n')
const vector = JSON.parse(await readFile(new URL('./signing-vector.json', import.meta.url), 'utf8'))
const api = 'https://barn.api.cow.fi/sepolia'
const relayer = '0xC7242d167563352E2BCA4d71C043fbe542DB8FB2'
const approvalAbi = new Interface(['function approve(address,uint256) returns (bool)'])
const quoteId = 42
const now = vector.order.validTo - 1200
const expiration = new Date((now + 60) * 1000).toISOString()

async function arrange(t, { answer = 'y', verified = true, loseSubmission = false } = {}) {
  const dir = await mkdtemp(fileURLToPath(new URL('./.snippets-', import.meta.url)))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const module = join(dir, 'order.mjs')
  await writeFile(module, program)
  const env = {
    RPC_URL: 'https://sepolia-rpc.invalid',
    TEST_PRIVATE_KEY: '0x' + '11'.repeat(32), // Public fixture key. Never fund it.
    RECEIVER_ADDRESS: vector.order.receiver,
  }
  for (const [name, value] of Object.entries(env)) {
    const original = process.env[name]
    t.after(() => {
      if (original === undefined) delete process.env[name]
      else process.env[name] = original
    })
    process.env[name] = value
  }

  const events = []
  let approval
  t.mock.method(Date, 'now', () => now * 1000)
  t.mock.method(FetchRequest.prototype, 'send', () => { throw Error('Network access is blocked') })
  t.mock.method(JsonRpcProvider.prototype, 'getFeeData', async () => new FeeData(1_000_000_000n))

  function rpc({ method, params }) {
    switch (method) {
      case 'eth_chainId': return '0xaa36a7'
      case 'eth_getTransactionCount': return '0x0'
      case 'eth_estimateGas': return '0xc350'
      case 'eth_blockNumber': return '0x10'
      case 'eth_sendRawTransaction': {
        assert.equal(approval, undefined, 'Broadcast one approval')
        approval = Transaction.from(params[0])
        const [spender, amount] = approvalAbi.decodeFunctionData('approve', approval.data)
        assert.equal(approval.chainId, BigInt(vector.domain.chainId))
        assert.equal(approval.from, vector.owner)
        assert.equal(approval.to.toLowerCase(), vector.order.sellToken)
        assert.equal(spender, relayer)
        assert.equal(amount, BigInt(vector.order.sellAmount))
        events.push('approve')
        return approval.hash
      }
      case 'eth_getTransactionReceipt':
        assert.equal(params[0], approval.hash)
        events.push('receipt')
        return {
          to: approval.to, from: approval.from, transactionHash: approval.hash,
          blockHash: '0x' + 'ab'.repeat(32), blockNumber: '0x10', transactionIndex: '0x0',
          status: '0x1', gasUsed: '0xc350', cumulativeGasUsed: '0xc350',
          effectiveGasPrice: '0x3b9aca00', logs: [],
        }
      default: throw Error(`Unexpected RPC method ${method}`)
    }
  }
  t.mock.method(JsonRpcProvider.prototype, '_send', async payload =>
    (Array.isArray(payload) ? payload : [payload]).map(request =>
      ({ id: request.id, jsonrpc: '2.0', result: rpc(request) })))

  t.mock.method(console, 'log', (...args) => {
    if (args[0]?.quoteExpiresAt) {
      assert.deepEqual(args[0], { owner: vector.owner, ...vector.order, quoteExpiresAt: expiration })
      events.push('review')
    } else if (args[0] === 'Save this order UID:') {
      assert.equal(args[1], vector.uid)
      assert.equal(args[1].slice(0, 66), vector.digest)
      events.push('uid')
    }
  })
  t.mock.method(readline, 'createInterface', () => ({
    question: async () => {
      assert.equal(events.at(-1), 'review')
      events.push('consent')
      return answer
    },
    close() {},
  }))
  const signTypedData = Wallet.prototype.signTypedData
  t.mock.method(Wallet.prototype, 'signTypedData', function (...args) {
    assert.equal(events.at(-1), 'consent')
    assert.equal(answer, 'y')
    events.push('sign')
    return signTypedData.apply(this, args)
  })
  const timeout = t.mock.method(AbortSignal, 'timeout')
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.method, 'POST')
    assert.equal(options.headers['Content-Type'], 'application/json')
    assert.ok(options.signal instanceof AbortSignal, `Missing deadline for ${url}`)
    const deadline = timeout.mock.calls.find(call => call.result === options.signal)
    const body = JSON.parse(options.body)
    if (url === `${api}/api/v1/quote`) {
      assert.deepEqual(deadline?.arguments, [15_000])
      assert.equal(events.at(-1), 'receipt')
      events.push('quote')
      assert.deepEqual(body, {
        sellToken: vector.order.sellToken, buyToken: vector.order.buyToken, from: vector.owner,
        receiver: vector.order.receiver, kind: 'sell', appData: vector.appData,
        sellAmountBeforeFee: vector.order.sellAmount, validFor: 1200,
        priceQuality: 'verified', signingScheme: 'eip712',
      })
      return Response.json({
        quote: {
          ...vector.order, sellAmount: '118646335338956442', feeAmount: '1353664661043558',
          buyAmount: '30000000000000000000', appData: vector.appData,
          appDataHash: vector.order.appData,
          gasAmount: '150000', gasPrice: '15000000000', sellTokenPrice: '1',
        },
        from: vector.owner, expiration, id: quoteId, verified,
      })
    }
    assert.equal(url, `${api}/api/v1/orders`, 'Only the two pinned Order Book endpoints are stubbed')
    assert.equal(options.redirect, 'error')
    assert.equal(events.at(-1), 'uid')
    events.push('submit')
    assert.deepEqual(deadline?.arguments, [30_000])
    assert.deepEqual(body, {
      ...vector.order, signature: vector.signature, signingScheme: 'eip712',
      from: vector.owner, appData: vector.appData, appDataHash: vector.order.appData, quoteId,
    })
    if (loseSubmission) throw TypeError('Simulated loss of POST response')
    return Response.json(vector.uid, { status: 201 })
  })
  return { run: () => import(pathToFileURL(module).href), events }
}

test('the page approves, signs the SDK vector, prints its UID and submits once', async t => {
  const { run, events } = await arrange(t)
  await run()
  assert.deepEqual(events, ['approve', 'receipt', 'quote', 'review', 'consent', 'sign', 'uid', 'submit'])
})

test('declining the displayed terms stops before signing and submission', async t => {
  const { run, events } = await arrange(t, { answer: 'n' })
  await assert.rejects(run, /Order declined/)
  assert.deepEqual(events, ['approve', 'receipt', 'quote', 'review', 'consent'])
})

test('an unverified quote never reaches the owner prompt or submission', async t => {
  const { run, events } = await arrange(t, { verified: false })
  await assert.rejects(run, /quote could not be verified/)
  assert.deepEqual(events, ['approve', 'receipt', 'quote'])
})

test('a lost response preserves the printed UID and does not trigger another POST', async t => {
  const { run, events } = await arrange(t, { loseSubmission: true })
  await assert.rejects(run, /Simulated loss of POST response/)
  assert.deepEqual(events, ['approve', 'receipt', 'quote', 'review', 'consent', 'sign', 'uid', 'submit'])
})
