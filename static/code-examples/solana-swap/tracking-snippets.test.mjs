import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { Connection, PublicKey, SolanaJSONRPCError } from '@solana/web3.js'
import {
  encodeOrderIntent, getSolanaSettlementProgramId,
} from '@cowprotocol/sdk-trading-solana'

const page = await readFile(new URL(
  '../../../docs/cow-protocol/integrate/solana.mdx', import.meta.url,
), 'utf8')
const blocks = [...page.matchAll(/^```js\n([\s\S]*?)^```$/gm)]
  .map(match => match[1])
assert.equal(blocks.length, 4)

const genesis = '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d'
const key = byte => new PublicKey(Buffer.alloc(32, byte))
const slot = 452

function fixture(env = 'staging', { extraIntentFlags = 0 } = {}) {
  const program = getSolanaSettlementProgramId(env)
  const owner = env === 'staging' ? key(5)
    : PublicKey.findProgramAddressSync([Buffer.from('vault-fixture')], program)[0]
  const intent = Buffer.from(encodeOrderIntent({
    owner, sellTokenAccount: key(22), sellMint: key(23),
    buyTokenAccount: key(24), buyMint: key(25),
    sellAmount: 9_007_199_254_741_999n, buyAmount: 9_007_199_254_741_999n,
    validTo: 2_000_000_000, kind: env === 'staging' ? 'sell' : 'buy',
    partiallyFillable: true, appData: Buffer.alloc(32, 26),
  }))
  intent[180] |= extraIntentFlags
  const uid = createHash('sha256').update(intent).digest()
  const [pda, bump] = PublicKey.findProgramAddressSync(
    [Buffer.from('settlement v0.5    '), uid, Buffer.from('order')], program,
  )
  const data = Buffer.alloc(264)
  Buffer.of(128, bump, 1).copy(data)
  data.writeBigUInt64LE(9_007_199_254_740_993n, 3)
  data.writeBigUInt64LE(9_007_199_254_740_994n, 11)
  key(27).toBuffer().copy(data, 19)
  intent.copy(data, 51)
  const input = {
    COW_ENV: env, SETTLEMENT_PROGRAM: program.toBase58(),
    ORDER_UID: '0x' + uid.toString('hex'), ORDER_PDA: pda.toBase58(),
    ORDER_OWNER: owner.toBase58(),
  }
  return { input, data, program, intent }
}

async function arrange(t, {
  order = fixture(), input, inspectOnly, missing, wrongCluster,
  listed = true, accountOverrides, rpcFailure,
} = {}) {
  const env = {
    RPC_URL: 'https://tracker.invalid/', COMMITMENT: undefined,
    CREATION_SIGNATURE: undefined, COW_API_BEARER_TOKEN: 'fixture-token',
    ...order.input, ...input,
  }
  for (const [name, value] of Object.entries(env)) {
    const old = process.env[name]
    t.after(() => {
      if (old === undefined) delete process.env[name]
      else process.env[name] = old
    })
    if (value === undefined) delete process.env[name]
    else process.env[name] = value
  }

  const dir = await mkdtemp(fileURLToPath(new URL('./.tracking-', import.meta.url)))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const module = pathToFileURL(join(dir, 'track-order.mjs'))
  const code = inspectOnly ? [blocks[0], blocks[2]] : blocks
  await writeFile(module, code.join('\n'))

  const calls = []
  const logs = []
  const receipts = []
  const creation = { slot: 450, err: null, confirmationStatus: 'confirmed' }
  const indexed = {
    orderPda: order.input.ORDER_PDA, status: 'open', creationTxSignature: 'candidate',
  }
  const firstPage = Array.from({ length: 100 }, (_, instructionIndex) => ({
    txSignature: 'settlement-a', instructionIndex,
  }))
  const lastPage = [{ txSignature: 'settlement-b', instructionIndex: 3 }]
  t.mock.method(console, 'log', value => logs.push(value))
  t.mock.method(console, 'dir', value => receipts.push(value))
  t.mock.method(Connection.prototype, 'getGenesisHash', async function () {
    calls.push('genesis')
    this.getBlockHeight = async commitment => {
      calls.push('height')
      assert.equal(commitment, 'confirmed')
      return 500
    }
    if (rpcFailure === 'genesis') throw Error('Fixture RPC error')
    return wrongCluster ? key(2).toBase58() : genesis
  })
  t.mock.method(Connection.prototype, 'getSignatureStatuses', async (signatures, options) => {
    calls.push('creation')
    assert.deepEqual(signatures, [env.CREATION_SIGNATURE])
    assert.deepEqual(options, { searchTransactionHistory: true })
    return { value: [creation] }
  })
  t.mock.method(Connection.prototype, 'getAccountInfoAndContext', async (pda, commitment) => {
    calls.push('account')
    assert.equal(pda.toBase58(), order.input.ORDER_PDA)
    assert.equal(commitment, env.COMMITMENT ?? 'finalized')
    if (rpcFailure === 'account') throw Error('Fixture RPC error')
    const value = missing ? null : {
      owner: order.program, executable: false, data: order.data, ...accountOverrides,
    }
    return { context: { slot }, value }
  })
  t.mock.method(Connection.prototype, 'getParsedTransaction', async (signature, options) => {
    assert.deepEqual(options, { commitment: 'finalized', maxSupportedTransactionVersion: 0 })
    calls.push(signature)
    if (rpcFailure === 'receipt') {
      assert.equal(signature, 'settlement-a')
      throw new SolanaJSONRPCError({
        code: -32015, message: 'Transaction version (1) is not supported',
      }, 'failed to get transaction')
    }
    return signature === 'settlement-a' ? { slot, meta: { err: null } } : null
  })
  t.mock.method(globalThis, 'fetch', async (url, { headers }) => {
    assert(!inspectOnly, 'Account-only inspection does not use the Order Book')
    assert.equal(headers.Authorization, 'Bearer fixture-token')
    const request = new URL(url)
    const host = env.COW_ENV === 'staging' ? 'barn.api.cow.fi' : 'api.cow.fi'
    assert.equal(request.origin, 'https://' + host)
    if (request.pathname === '/solana/api/v1/orders/' + order.input.ORDER_UID) {
      calls.push('order')
      return listed ? Response.json(indexed) : new Response(null, { status: 404 })
    }
    assert.equal(request.pathname, '/solana/api/v2/trades')
    const query = request.searchParams
    assert.equal(query.get('orderUid'), order.input.ORDER_UID)
    assert.equal(query.get('limit'), '100')
    const offset = query.get('offset')
    calls.push('trades-' + offset)
    if (offset === '0') return Response.json(firstPage)
    assert.equal(offset, '100')
    return Response.json(lastPage)
  })
  return {
    run: () => import(module.href), calls, logs, receipts, creation, indexed,
    fills: [...firstPage, ...lastPage],
  }
}

test('tracking reads the saved creation, verified PDA and all indexed fill pages', async t => {
  const order = fixture()
  const flow = await arrange(t, { order, input: { CREATION_SIGNATURE: 'saved-signature' } })
  await flow.run()
  assert.deepEqual(flow.calls, [
    'genesis', 'order', 'creation', 'height', 'account', 'trades-0', 'trades-100',
    'settlement-a', 'settlement-b',
  ])
  assert.deepEqual(flow.logs[0], {
    uid: order.input.ORDER_UID, order: flow.indexed, creation: flow.creation, blockHeight: 500,
  })
  assert.equal(flow.logs[1].status, 'verified')
  assert.deepEqual(JSON.parse(flow.logs[2]), { fills: flow.fills })
  assert.deepEqual(flow.receipts, [
    { signature: 'settlement-a', receipt: { slot, meta: { err: null } } },
    { signature: 'settlement-b', receipt: null },
  ])
})

test('all fills are printed before the first receipt RPC error stops collection', async t => {
  const flow = await arrange(t, { rpcFailure: 'receipt' })
  await assert.rejects(flow.run, { code: -32015 })
  assert.deepEqual(JSON.parse(flow.logs[2]), { fills: flow.fills })
  assert.deepEqual(flow.calls, [
    'genesis', 'order', 'height', 'account', 'trades-0', 'trades-100',
    'settlement-a',
  ])
  assert.deepEqual(flow.receipts, [])
})

test('a sponsored 404 still checks the PDA and fills without reading a signature', async t => {
  const flow = await arrange(t, { missing: true, listed: false })
  await flow.run()
  assert(!flow.calls.includes('creation'))
  assert.equal(flow.logs[0].order, null)
  assert.equal(flow.logs[1].status, 'missing')
  assert.equal(flow.logs[1].slot, slot)
  assert(flow.calls.includes('trades-100'))
})

for (const env of ['staging', 'prod']) {
  test(`the account-only steps verify a ${env} account with two public RPC calls`, async t => {
    const order = fixture(env)
    const commitment = env === 'staging' ? 'finalized' : 'confirmed'
    const flow = await arrange(t, {
      order, inspectOnly: true,
      input: { COMMITMENT: commitment, ORDER_UID: order.input.ORDER_UID.slice(2) },
    })
    await flow.run()
    assert.deepEqual(flow.calls, ['genesis', 'account'])
    assert.deepEqual(flow.logs, [{
      uid: order.input.ORDER_UID, orderPda: order.input.ORDER_PDA, slot,
      commitment, status: 'verified', intentHex: order.intent.toString('hex'),
      cancelled: true, createdBy: key(27).toBase58(),
      sellAmountWithdrawn: '9007199254740993', buyAmountReceived: '9007199254740994',
    }])
  })
}

for (const [name, settings, error, calls] of [
  ['wrong cluster', { wrongCluster: true }, /Wrong cluster/, ['genesis']],
  ['wrong program', { input: { SETTLEMENT_PROGRAM: key(2).toBase58() } },
    /does not match/, []],
  ['wrong PDA', { input: { ORDER_PDA: key(3).toBase58() } }, /does not match/, []],
  ['bad UID', { input: { ORDER_UID: '0x11' } }, /32-byte UID/, []],
  ['account RPC error', { rpcFailure: 'account' }, /RPC error/, ['genesis', 'account']],
  ['wrong account program', { accountOverrides: { owner: key(3) } },
    /account owner/, ['genesis', 'account']],
  ['wrong intent owner', { input: { ORDER_OWNER: key(3).toBase58() } },
    /UID or owner/, ['genesis', 'account']],
]) {
  test(`the account steps reject ${name} without reporting a verified snapshot`, async t => {
    const flow = await arrange(t, { inspectOnly: true, ...settings })
    await assert.rejects(flow.run, error)
    assert.deepEqual(flow.calls, calls)
    assert.deepEqual(flow.logs, [])
  })
}

for (const [name, offset] of [['bump', 1], ['intent hash', 263]]) {
  test(`the account steps reject a changed ${name}`, async t => {
    const order = fixture()
    order.data[offset] ^= 1
    const flow = await arrange(t, { order, inspectOnly: true })
    await assert.rejects(flow.run, /bump|UID or owner/)
    assert.deepEqual(flow.logs, [])
  })
}

test('the account steps reject unsupported flags under a matching UID and PDA', async t => {
  const order = fixture('staging', { extraIntentFlags: 1 })
  const flow = await arrange(t, { order, inspectOnly: true })
  await assert.rejects(flow.run, /Invalid cancellation byte, intent flags, or order amounts/)
  assert.deepEqual(flow.calls, ['genesis', 'account'])
  assert.deepEqual(flow.logs, [])
})
