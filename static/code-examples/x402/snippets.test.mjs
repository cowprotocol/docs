import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import readline from 'node:readline/promises'
import { encodeFunctionData } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { FileClientChannelStorage } from '@x402/evm/batch-settlement/client/file-storage'

const page = await readFile(new URL(
  '../../../docs/cow-protocol/integrate/x402-recovery.mdx', import.meta.url,
), 'utf8')
const extract = text => [...text.matchAll(/^\x60\x60\x60javascript\n([\s\S]*?)^\x60\x60\x60$/gm)]
  .map(([, block]) => block).join('\n')
const example = anchor => extract(page.split(`{#${anchor}}`)[1].split(/^## /m)[0])
const quote = example('complete-quote-example')
const withdrawal = example('withdraw-unused-funds')
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor
const privateKey = '0x' + '11'.repeat(32) // Public fixture, never fund.
const account = privateKeyToAccount(privateKey)
const endpoint = 'https://x402.cow.fi/mainnet/api/v1/quote'
const network = 'eip155:8453'
const offer = {
  scheme: 'batch-settlement', network, amount: '1000', maxTimeoutSeconds: 300,
  asset: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
  payTo: '0xaa0a2b5E68351C46474f4CE142A1357e25EedBA9',
  extra: {
    receiverAuthorizer: '0x0DA62b1f9904AB97be179579A32533210d7ebBA5',
    assetTransferMethod: 'eip3009', name: 'USD Coin', version: '2',
    minDeposit: '1000000', withdrawDelay: 3600,
  },
}
const base64 = data => Buffer.from(JSON.stringify(data)).toString('base64')

// Selectors from the Batch Settlement ABI in the installed @x402/evm 2.26.0.
const withdrawalSelectors = {
  channels: '0x7a7ebd7b',
  pendingWithdrawals: '0xb7f06ebe',
  initiateWithdraw: '0xcf5cf3dc',
  finalizeWithdraw: '0xe88377b1',
}
function assertWithdrawalSelector(call) {
  const { functionName } = call
  assert.equal(encodeFunctionData(call).slice(0, 10),
    withdrawalSelectors[functionName], functionName + ' selector')
}

async function run(source, viem) {
  const names = [], values = []
  const imports = /^import\s+(?:\{([^}]+)\}|(\w+))\s+from '([^']+)'$/gm
  for (const [, bindings, name, specifier] of source.matchAll(imports)) {
    const exports = { ...(await import(specifier)),
      ...(specifier === 'viem' ? viem : {}) }
    if (name) {
      names.push(name)
      values.push(exports.default)
    } else {
      for (const item of bindings.split(',').map(item => item.trim()).filter(Boolean)) {
        const [key, alias] = item.split(/\s+as\s+/)
        assert(key in exports, 'Missing export ' + key)
        names.push(alias ?? key)
        values.push(exports[key])
      }
    }
  }
  await new AsyncFunction(...names, source.replace(imports, ''))(...values)
}

async function arrange(t, {
  reply = 'paid', answer = 'y', receiptTotal = '1000',
} = {}) {
  const old = process.cwd()
  const dir = await mkdtemp(join(tmpdir(), 'x402-snippets-'))
  process.chdir(dir)
  t.after(async () => {
    process.chdir(old)
    await rm(dir, { recursive: true, force: true })
  })
  for (const [key, value] of Object.entries({
    RPC_URL: 'https://rpc.invalid', PRIVATE_KEY: privateKey, BUY_QUOTE: '1',
  })) {
    const oldValue = process.env[key]
    t.after(() => oldValue === undefined ? delete process.env[key] : process.env[key] = oldValue)
    process.env[key] = value
  }
  const logs = [], requests = [], writes = [], prompts = []
  t.mock.method(readline, 'createInterface', () => ({
    question: async message => { prompts.push(message); return answer },
    close: () => {},
  }))
  let payload, balance = 0n, initiated = 0n, timestamp = 10_000n
  t.mock.method(console, 'log', (value) => logs.push(value))
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, endpoint)
    assert.equal(options.redirect, 'error')
    assert.equal(options.method, 'POST')
    const body = JSON.parse(options.body)
    const signature = new Headers(options.headers).get('PAYMENT-SIGNATURE')
    requests.push(signature ? 'signed' : 'unsigned')
    if (!signature) {
      return new Response(null, { status: 402, headers: {
        'PAYMENT-REQUIRED': base64({ x402Version: 2, accepts: [offer] }),
      } })
    }
    payload = JSON.parse(Buffer.from(signature, 'base64').toString()).payload
    assert.equal(payload.voucher.maxClaimableAmount, '1000')
    assert.equal(payload.channelConfig.payer, account.address)
    assert.equal(payload.type, 'deposit')
    assert.equal(payload.deposit.amount, '1000000')
    if (reply === 'correction') return new Response(null, { status: 402 })
    balance = 1_000_000n
    const receipt = {
      success: reply !== 'failed receipt', network, payer: account.address,
      extra: { chargedAmount: '1000',
        channelState: { channelId: payload.voucher.channelId,
          chargedCumulativeAmount: receiptTotal } },
    }
    const result = reply === 'bad quote' ? {} : { quote: { ...body,
      sellAmount: body.sellAmountBeforeFee, buyAmount: '1', feeAmount: '0' } }
    return Response.json(result, { headers: { 'PAYMENT-RESPONSE': base64(receipt) } })
  })
  const rpc = {
    getChainId: async () => 8453,
    getBlockNumber: async () => 1n,
    getBlock: async () => ({ number: 1n, timestamp }),
    readContract: async call => {
      const { functionName } = call
      // The SDK also reads the escrow while creating the payment payload.
      if (call.abi.some(item => item.name === 'initiateWithdraw')) {
        assertWithdrawalSelector(call)
      }
      if (functionName === 'channels') return [balance, 0n]
      if (functionName === 'pendingWithdrawals') {
        return [initiated ? balance : 0n, initiated]
      }
      assert.fail('Unexpected RPC ' + functionName)
    },
    simulateContract: async options => {
      assertWithdrawalSelector(options)
      if (options.functionName === 'finalizeWithdraw') {
        assert(initiated && timestamp >= initiated + 3600n, 'withdrawal delay')
      }
      return { request: options }
    },
    waitForTransactionReceipt: async () => ({ status: 'success', blockNumber: 2n }),
  }
  const viem = {
    createPublicClient: () => rpc,
    createWalletClient: () => ({
      writeContract: async request => {
        writes.push(request)
        if (request.functionName === 'initiateWithdraw') initiated = timestamp
        else { initiated = 0n; balance = 0n }
        return '0x' + '22'.repeat(32)
      },
    }),
  }
  async function withdraw(action, ...args) {
    const [file] = await readdir('./x402-channels')
    const oldArgv = process.argv
    const oldChannel = process.env.CHANNEL
    process.env.CHANNEL = './x402-channels/' + file
    process.argv = ['node', 'withdraw.mjs', action, ...args]
    try { await run(withdrawal, viem) } finally {
      process.argv = oldArgv
      if (oldChannel === undefined) delete process.env.CHANNEL
      else process.env.CHANNEL = oldChannel
    }
  }
  return { requests, logs, writes, withdraw, prompts, viem,
    quote: () => run(quote, viem), payload: () => payload,
    wait: () => { timestamp += 3600n } }
}

test('buys once, records the charge, and submits each withdrawal action separately', async t => {
  const f = await arrange(t)
  await f.quote()
  assert.deepEqual(f.requests, ['unsigned', 'signed'])
  assert.equal(f.logs.at(-1).quote.buyAmount, '1')
  assert.equal(f.prompts.length, 1)
  const id = f.payload().voucher.channelId
  const store = new FileClientChannelStorage({ directory: './x402-state' })
  assert.equal((await store.get(id)).chargedCumulativeAmount, '1000')
  await f.withdraw('status')
  assert.equal(f.writes.length, 0)
  assert.equal(f.prompts.length, 1)
  await f.withdraw('initiate')
  assert.equal(f.writes[0].functionName, 'initiateWithdraw')
  assert.equal(f.writes[0].args[1], 1_000_000n)
  await assert.rejects(f.withdraw('finalize'), /withdrawal delay/)
  f.wait()
  await f.withdraw('finalize')
  assert.deepEqual(f.writes.map(write => write.functionName),
    ['initiateWithdraw', 'finalizeWithdraw'])
  assert.equal(f.prompts.length, 4)
})

test('a mismatched channel file stops status and withdrawals before RPC or wallet access', async t => {
  const f = await arrange(t)
  await f.quote()
  const file = `./x402-channels/${f.payload().voucher.channelId}.json`
  const saved = JSON.parse(await readFile(file, 'utf8'))
  saved.channelId = '0x' + 'ff'.repeat(32)
  await writeFile(file, JSON.stringify(saved))
  const rpc = t.mock.method(f.viem, 'createPublicClient')
  const wallet = t.mock.method(f.viem, 'createWalletClient')
  const before = f.logs.length
  for (const action of ['status', 'initiate', 'finalize']) {
    await assert.rejects(f.withdraw(action), /Channel configuration mismatch/)
  }
  assert.equal(f.logs.length, before)
  assert.equal(rpc.mock.callCount(), 0)
  assert.equal(wallet.mock.callCount(), 0)
  assert.equal(f.prompts.length, 1) // Only the original purchase.
  assert.deepEqual(f.writes, [])
})

test('legacy files derive the ID and check the original filename against the configuration', async t => {
  const f = await arrange(t)
  await f.quote()
  const id = f.payload().voucher.channelId
  const file = `./x402-channels/${id}.json`
  const saved = JSON.parse(await readFile(file, 'utf8'))
  delete saved.channelId
  await writeFile(file, JSON.stringify(saved))
  await f.withdraw('status')
  assert.equal(f.logs.at(-1).channelId, id)
  saved.channelConfig.withdrawDelay += 1
  await writeFile(file, JSON.stringify(saved))
  await assert.rejects(f.withdraw('status'), /Channel configuration mismatch/)
})

test('does not turn a corrective 402 into another purchase', async t => {
  const f = await arrange(t, { reply: 'correction' })
  await assert.rejects(f.quote(), /reconcile/)
  assert.deepEqual(f.requests, ['unsigned', 'signed'])
  const store = new FileClientChannelStorage({ directory: './x402-state' })
  const state = await store.get(f.payload().voucher.channelId)
  assert.equal(BigInt(state?.chargedCumulativeAmount ?? '0'), 0n)
  assert.equal(BigInt(state?.balance ?? '0'), 0n)
})

test('records a verified charge when the response body has no usable quote', async t => {
  const f = await arrange(t, { reply: 'bad quote' })
  await f.quote()
  assert.equal(f.logs.at(-1).quote, undefined)
  const store = new FileClientChannelStorage({ directory: './x402-state' })
  assert.equal((await store.get(f.payload().voucher.channelId)).chargedCumulativeAmount, '1000')
})

test('declining the offer leaves the request unsigned', async t => {
  const f = await arrange(t, { answer: 'n' })
  await assert.rejects(f.quote(), /Declined/)
  assert.deepEqual(f.requests, ['unsigned'])
  assert.equal(f.prompts.length, 1)
})

test('the preview stops before reading a key or making a payment', async t => {
  const f = await arrange(t)
  delete process.env.BUY_QUOTE
  delete process.env.PRIVATE_KEY
  await f.quote()
  assert.deepEqual(f.requests, ['unsigned'])
  assert.equal(f.logs[0].amount, '1000')
  assert.equal(f.prompts.length, 0)
})

test('a failed receipt leaves cumulative charge unconfirmed', async t => {
  const f = await arrange(t, { reply: 'failed receipt' })
  await assert.rejects(f.quote(), /Reconcile the charge/)
  assert.deepEqual(f.requests, ['unsigned', 'signed'])
  const store = new FileClientChannelStorage({ directory: './x402-state' })
  const state = await store.get(f.payload().voucher.channelId)
  assert.equal(BigInt(state?.chargedCumulativeAmount ?? '0'), 0n)
})

test('an inconsistent cumulative total stops before reporting a charge', async t => {
  const f = await arrange(t, { receiptTotal: '1001' })
  await assert.rejects(f.quote(), /Follow the payment recovery procedure/)
  assert.deepEqual(f.requests, ['unsigned', 'signed'])
  assert.equal(f.logs.some(log => log.receipt || log.quote), false)
  const store = new FileClientChannelStorage({ directory: './x402-state' })
  const state = await store.get(f.payload().voucher.channelId)
  assert.equal(state.chargedCumulativeAmount, '0')
})

test('a positive charge cannot be verified against an unchanged total', async t => {
  const f = await arrange(t, { receiptTotal: '0' })
  await assert.rejects(f.quote(), /Follow the payment recovery procedure/)
  assert.equal(f.logs.some(log => log.receipt || log.quote), false)
})
