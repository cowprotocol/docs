import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import readline from 'node:readline/promises'
import { test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { keccak_256 } from '@noble/hashes/sha3'
import { OrderBookApi } from '@cowprotocol/sdk-order-book'
import { Connection, Keypair, PublicKey, Transaction } from '@solana/web3.js'
import { decodeApproveInstruction, getAssociatedTokenAddressSync } from '@solana/spl-token'
import {
  buildCreateOrderInstruction, encodeOrderIntent, findOrderPda,
  getSolanaDelegateAuthority, getSolanaQuoteAmountsAndCosts,
  getSolanaSettlementProgramId,
} from '@cowprotocol/sdk-trading-solana'
import bs58 from 'bs58'

const pages = new URL('../../../docs/build/solana/', import.meta.url)
const sources = {}
for (const name of ['sdk', 'api']) {
  const page = await readFile(new URL(`quickstart-${name}.mdx`, pages), 'utf8')
  const blocks = [...page.matchAll(/^```javascript\r?\n([\s\S]*?)^```\s*$/gm)]
  assert(blocks.length > 0)
  for (const [, code] of blocks) {
    assert(code.trimEnd().split('\n').every(line => line.length <= 80))
  }
  sources[name] = blocks.map(([, code]) => code).join('\n')
}

const key = seed => Keypair.fromSeed(Buffer.alloc(32, seed))
// Public deterministic test keys. Never fund.
const owner = key(7), sponsor = key(8)
const recent = { blockhash: key(9).publicKey.toBase58(), lastValidBlockHeight: 500 }
const rpcUrl = 'https://rpc.invalid/'
const api = 'https://barn.api.cow.fi/solana/api/v1'
const sellToken = 'So11111111111111111111111111111111111111112'
const buyToken = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
const sellMint = new PublicKey(sellToken), buyMint = new PublicKey(buyToken)
const sellAta = getAssociatedTokenAddressSync(sellMint, owner.publicKey)
const buyAta = getAssociatedTokenAddressSync(buyMint, owner.publicKey)
const program = getSolanaSettlementProgramId('staging')
const delegate = getSolanaDelegateAuthority('staging')
const sellAmount = 1_000_000n

function buildQuote(body, { funder, verified, expired, id, quoteFields }) {
  const now = Date.now()
  return {
    from: body.from, id, verified, funder,
    expiration: new Date(now + (expired ? -1_000 : 120_000)).toISOString(),
    quote: {
      ...body, sellAmount: '990000', feeAmount: '10000', buyAmount: '200001',
      validTo: Math.floor(now / 1000) + 1200, partiallyFillable: false,
      gasAmount: '0', gasPrice: '0', sellTokenPrice: '0',
      costs: {
        token: buyToken, networkFees: '1800', buyTokenAtaCosts: '200',
        protocolFee: '0', total: '2000',
      },
      ...quoteFields,
    },
  }
}

async function arrange(t, name, {
  sponsored = false, lose = false, answer = 'y', verified = true, expired = false,
  funder = sponsor.publicKey.toBase58(), signer = owner, id = 42, quoteFields,
  quoteError, sponsoredResponse,
} = {}) {
  const dir = await mkdtemp(fileURLToPath(new URL('./.snippets-', import.meta.url)))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const module = join(dir, 'order.mjs')
  const keyFile = join(dir, 'key.json')
  await writeFile(module, sources[name])
  await writeFile(keyFile, JSON.stringify([...signer.secretKey]))
  const env = {
    OWNER_ADDRESS: owner.publicKey.toBase58(),
    SOLANA_SECRET_KEY_FILE: keyFile, RPC_URL: rpcUrl,
    FUNDING: sponsored ? 'sponsored' : 'owner-funded',
    COW_API_BEARER_TOKEN: 'fixture-token',
  }
  for (const [name, value] of Object.entries(env)) {
    const old = process.env[name]
    t.after(() => {
      if (old === undefined) delete process.env[name]
      else process.env[name] = old
    })
    process.env[name] = value
  }

  let saved, quote, registered, firstMessage
  const events = []
  t.mock.method(console, 'log', (label, record) => {
    if (label === 'Save before submitting:') {
      saved = record
      events.push('save')
    }
  })
  t.mock.method(readline, 'createInterface', () => ({
    question: async () => { events.push('review'); return answer },
    close() {},
  }))
  t.mock.method(Connection.prototype, 'getLatestBlockhash', async (commitment) => {
    assert.equal(commitment, 'confirmed')
    return recent
  })
  t.mock.method(Connection.prototype, 'sendRawTransaction', async bytes => {
    assert.equal(sponsored, false)
    submit(Buffer.from(bytes))
    return saved.signature
  })
  t.mock.method(Connection.prototype, 'confirmTransaction', async function (strategy) {
    assert.equal(events.at(-1), 'send')
    assert.equal(this.commitment, 'confirmed')
    assert.deepEqual(strategy, { signature: saved.signature, ...recent })
    events.push('confirm')
    return { value: { err: null } }
  })
  const postSponsored = t.mock.method(OrderBookApi.prototype, 'sendSolanaOrder')
  const getOrder = t.mock.method(OrderBookApi.prototype, 'getOrder')
  t.mock.method(Connection.prototype, 'getAccountInfo', async pda => {
    assert.equal(pda.toBase58(), saved.orderPda)
    events.push('pda')
    return null
  })

  function submit(bytes) {
    assert.equal(events.at(-1), 'save')
    assert(saved && registered, 'Save identifiers and register appData before writing')
    events.push('send')
    assert.equal(firstMessage, undefined, 'Submit one new signed message')
    firstMessage = bytes
    const sent = Transaction.from(bytes)
    const payer = sponsored ? sponsor.publicKey : owner.publicKey
    assert(sent.feePayer.equals(payer))
    assert.equal(sent.recentBlockhash, recent.blockhash)
    assert(sent.verifySignatures(!sponsored))
    assert.deepEqual(sent.signatures.map(({ publicKey }) => publicKey.toBase58()),
      sponsored ? [payer.toBase58(), owner.publicKey.toBase58()] : [payer.toBase58()])
    assert(sent.signatures.at(-1).signature)
    assert.equal(saved.signature, sponsored ? null : bs58.encode(sent.signature))
    if (sponsored) assert.equal(sent.signature, null)
    assert.equal(saved.blockhash, recent.blockhash)
    assert.equal(saved.lastValidBlockHeight, recent.lastValidBlockHeight)

    const { amountsToSign } = getSolanaQuoteAmountsAndCosts({
      quoteResponse: quote, slippagePercentBps: 50,
    })
    assert.deepEqual(amountsToSign, { sellAmount, buyAmount: 199_001n })
    const intent = {
      ...amountsToSign, owner: owner.publicKey, sellTokenAccount: sellAta,
      buyTokenAccount: buyAta, sellMint, buyMint, kind: 'sell',
      partiallyFillable: false, validTo: quote.quote.validTo, appData: registered,
    }
    const intentBytes = Buffer.from(encodeOrderIntent(intent))
    const digest = createHash('sha256').update(intentBytes).digest()
    const [orderPda] = findOrderPda(program, digest, 'staging')
    assert.equal(saved.uid, '0x' + digest.toString('hex'))
    assert.equal(saved.orderPda, orderPda.toBase58())

    assert.equal(sent.instructions.length, 2)
    const approval = decodeApproveInstruction(sent.instructions[0])
    assert(approval.keys.account.pubkey.equals(sellAta))
    assert(approval.keys.delegate.pubkey.equals(delegate))
    assert(approval.keys.owner.pubkey.equals(owner.publicKey))
    assert.equal(approval.data.amount, sellAmount)
    const expectedCreate = buildCreateOrderInstruction({
      programId: program, owner: owner.publicKey, createdBy: payer, orderPda, intent,
    })
    const actualCreate = sent.instructions[1]
    assert(actualCreate.programId.equals(expectedCreate.programId))
    assert.deepEqual(actualCreate.data, expectedCreate.data)
    assert.deepEqual(actualCreate.keys.map(key => key.pubkey.toBase58()),
      expectedCreate.keys.map(key => key.pubkey.toBase58()))
    // Solana messages encode privileges globally. The payer is writable in
    // the decoded creation instruction even when specified read-only there.
    assert.deepEqual(actualCreate.keys.map(key => key.isSigner), [true, true, false, false])
    assert.deepEqual(actualCreate.keys.map(key => key.isWritable),
      [!sponsored, true, true, false])
    if (lose) throw TypeError('fixture lost response')
  }

  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const body = options.body === undefined ? undefined : JSON.parse(options.body)
    const headers = new Headers(options.headers)
    assert.equal(headers.get('Authorization'), 'Bearer fixture-token')
    if (url === api + '/quote') {
      events.push('quote')
      assert.equal(options.method, 'POST')
      assert.equal(body.from, owner.publicKey.toBase58())
      assert.equal(body.receiver, body.from)
      assert.equal(body.sellToken, sellToken)
      assert.equal(body.buyToken, buyToken)
      assert.equal(body.kind, 'sell')
      assert.equal(body.sellAmountBeforeFee, String(sellAmount))
      assert.equal(body.validFor, 1200)
      assert.equal(body.priceQuality, 'verified')
      if (quoteError) return Response.json({ errorType: quoteError }, { status: 400 })
      quote = buildQuote(body, { funder, verified, expired, id, quoteFields })
      return Response.json(quote)
    }
    if (url.startsWith(api + '/app_data/')) {
      assert.equal(events.at(-1), 'review')
      assert.equal(options.method, 'PUT')
      registered = Buffer.from(keccak_256(Buffer.from(body.fullAppData)))
      const hash = '0x' + registered.toString('hex')
      assert.equal(url, api + '/app_data/' + hash)
      if (name === 'api') {
        assert.equal(body.fullAppData, quote.quote.appData)
        assert.equal(hash, quote.quote.appDataHash)
      }
      events.push('appData')
      return Response.json(hash, { status: 201 })
    }
    if (url === api + '/orders') {
      assert.equal(sponsored, true)
      assert.equal(options.method, 'POST')
      assert.equal(postSponsored.mock.callCount(), name === 'sdk' ? 1 : 0)
      assert.deepEqual(Object.keys(body).sort(),
        id === null ? ['partiallySignedTx'] : ['partiallySignedTx', 'quoteId'])
      assert.equal(body.quoteId, id ?? undefined)
      const bytes = Buffer.from(body.partiallySignedTx, 'base64')
      assert.deepEqual(bytes.subarray(0, 65), Buffer.concat([Buffer.from([2]), Buffer.alloc(64)]))
      if (name === 'sdk' && lose && firstMessage) {
        assert.deepEqual(bytes, firstMessage)
        events.push('duplicate')
        return Response.json({ errorType: 'DuplicatedOrder' }, { status: 400 })
      }
      submit(bytes)
      return sponsoredResponse ?? Response.json(saved.uid, { status: 201 })
    }
    assert.equal(url, api + '/orders/' + saved.uid)
    assert.equal(getOrder.mock.callCount(), name === 'sdk' ? 1 : 0)
    if (!lose) assert.equal(events.at(-1), sponsored ? 'send' : 'confirm')
    assert.equal(options.method ?? 'GET', 'GET')
    events.push('status')
    if (lose) return Response.json({ errorType: 'OrderNotFound' }, { status: 404 })
    return Response.json({
      status: 'open', orderPda: saved.orderPda,
      executedSellAmount: '0', executedBuyAmount: '0',
    })
  })

  return { run: () => import(pathToFileURL(module).href), events }
}

for (const page of ['sdk', 'api']) {
  for (const sponsored of [false, true]) {
    const route = sponsored ? 'sponsored POST' : 'owner RPC'
    test(`${page} ${route}: signs the SDK-equivalent message and reads status`, async t => {
      const flow = await arrange(t, page, { sponsored })
      await flow.run()
      assert.deepEqual(flow.events, [
        'quote', 'review', 'appData', 'save', 'send',
        ...(sponsored ? [] : ['confirm']), 'status',
      ])
    })
    test(`${page} ${route}: a lost response stops after one submission`, async t => {
      const flow = await arrange(t, page, { sponsored, lose: true })
      await assert.rejects(flow.run, /fixture lost response/)
      assert.deepEqual(flow.events.slice(0, 5), ['quote', 'review', 'appData', 'save', 'send'])
      const recovery = page === 'sdk' && sponsored ? ['pda', 'status'] : []
      assert.deepEqual(flow.events.slice(5).sort(), recovery)
    })
  }

  test(`${page}: a sponsored request omits an unavailable quote ID`, async t => {
    const flow = await arrange(t, page, { sponsored: true, id: null })
    await flow.run()
    assert.deepEqual(flow.events, ['quote', 'review', 'appData', 'save', 'send', 'status'])
  })

  for (const [name, options, error, beforeReview] of [
    ['decline', { answer: 'n' }, /Order declined/],
    ['expired quote', { expired: true }, /expired/],
    ['wrong signing key', { signer: sponsor }, /Wallet owner mismatch/],
    ['unverified quote', { verified: false }, /verified quote|Quote failed/, true],
    ['owner is sponsor', { sponsored: true, funder: owner.publicKey.toBase58() }, /distinct/, true],
    ['missing sponsor', { sponsored: true, funder: null }, /distinct/, true],
  ]) {
    test(`${page}: ${name} prevents submission`, async t => {
      const flow = await arrange(t, page, options)
      await assert.rejects(flow.run, error)
      assert.equal(flow.events.includes('review'), !beforeReview)
      assert(!flow.events.includes('save'))
      assert(!flow.events.includes('send'))
    })
  }
}

test('api: quote errors are reported before submission', async t => {
  const flow = await arrange(t, 'api', { quoteError: 'InvalidBuyTokenAccount' })
  await assert.rejects(flow.run, /InvalidBuyTokenAccount/)
  assert.deepEqual(flow.events, ['quote'])
})

for (const page of ['api', 'sdk']) {
  test(`${page}: a changed budget prevents submission`, async t => {
    const flow = await arrange(t, page, { quoteFields: { feeAmount: '0' } })
    await assert.rejects(flow.run, /Check amounts/)
    assert.deepEqual(flow.events, ['quote'])
  })
}

for (const [reason, response] of [
  ['DuplicatedOrder', () => Response.json({ errorType: 'DuplicatedOrder' }, { status: 400 })],
  ['SponsoringDisabled', () => Response.json({ errorType: 'SponsoringDisabled' }, { status: 400 })],
  ['HTTP 400', () => new Response('Bad request', { status: 400 })],
]) {
  test(`api: sponsored rejection reports ${reason} and the recovery instruction`, async t => {
    const flow = await arrange(t, 'api', { sponsored: true, sponsoredResponse: response() })
    await assert.rejects(flow.run, { message: `${reason}. Look up the saved UID.` })
    assert.deepEqual(flow.events, ['quote', 'review', 'appData', 'save', 'send'])
  })
}
