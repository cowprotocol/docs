import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import readline from 'node:readline/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { syncBuiltinESMExports } from 'node:module'
import { test } from 'node:test'
import { ethers } from 'ethers'

const page = await readFile(new URL('../../../docs/build/guides/cancel-or-replace.mdx', import.meta.url), 'utf8')
const sdkSection = page.split(/^## Off-chain: TypeScript SDK$|^## Off-chain: raw HTTP and JavaScript /m)[1]
const blocks = [...sdkSection.matchAll(/^```typescript\n([\s\S]*?)^```$/gm)].map(([, code]) => code)
assert.equal(blocks.length, 3)
const vector = JSON.parse(await readFile(new URL('./vectors.json', import.meta.url), 'utf8'))
const { order, owner, domain } = vector
const { uid } = order
const types = { OrderCancellations: [{ name: 'orderUids', type: 'bytes[]' }] }
// Public fixture key. Never fund it.
const key = '0x' + '01'.padStart(64, '0')

async function fixture(t, {
  answer = 'y', missing = false, fallback = false, fail = false,
} = {}) {
  const dir = await mkdtemp(fileURLToPath(new URL('./.cancel-snippet-', import.meta.url)))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const module = join(dir, 'cancel.mjs')
  await writeFile(module, blocks.join('\n\n'))
  for (const [name, value] of Object.entries({
    ORDER_UIDS: uid, TEST_PRIVATE_KEY: key,
  })) {
    const old = process.env[name]
    process.env[name] = value
    t.after(() => {
      if (old === undefined) delete process.env[name]
      else process.env[name] = old
    })
  }
  t.mock.method(console, 'log', () => {})
  const calls = []
  t.mock.method(readline, 'createInterface', () => ({
    question: async () => { calls.push('review'); return answer },
    close() {},
  }))
  syncBuiltinESMExports()
  t.after(() => {
    t.mock.restoreAll()
    syncBuiltinESMExports()
  })
  const sign = ethers.Wallet.prototype._signTypedData
  const signTyped = t.mock.method(ethers.Wallet.prototype, '_signTypedData', async function (d, t, msg) {
    assert.equal(calls.at(-1), 'review')
    assert.deepEqual(d, domain)
    assert.deepEqual(t, types)
    assert.equal(ethers.utils._TypedDataEncoder.hash(d, t, msg), vector.batchDigest)
    if (fallback) throw Object.assign(Error('Unsupported typed data'), { code: -32603 })
    return sign.call(this, d, t, msg)
  })
  const signMessage = ethers.Wallet.prototype.signMessage
  const personalSign = t.mock.method(ethers.Wallet.prototype, 'signMessage', async function (data) {
    assert.ok(fallback)
    assert.equal(ethers.utils.hexlify(data), vector.batchDigest)
    return signMessage.call(this, data)
  })
  t.mock.method(globalThis, 'fetch', async (target, request) => {
    const url = new URL(target)
    assert.equal(url.origin, 'https://barn.api.cow.fi')
    if (request.method === 'GET') {
      if (url.pathname.endsWith('/orders/' + uid)) {
        calls.push('order')
        return missing
          ? Response.json({ errorType: 'OrderNotFound' }, { status: 404 })
          : Response.json(order)
      }
      assert.ok(url.pathname.endsWith('/trades'))
      assert.equal(url.searchParams.get('orderUid'), uid)
      calls.push('trades')
      return Response.json([])
    }
    assert.equal(request.method, 'DELETE')
    assert.equal(url.pathname, '/sepolia/api/v1/orders')
    calls.push('DELETE')
    const body = JSON.parse(request.body)
    assert.deepEqual(body.orderUids, [uid])
    if (fallback) {
      assert.equal(body.signingScheme, 'ethsign')
      assert.equal(ethers.utils.verifyMessage(ethers.utils.arrayify(vector.batchDigest), body.signature), owner)
    } else {
      assert.equal(body.signingScheme, 'eip712')
      assert.equal(body.signature, vector.signature)
    }
    if (fail) throw Error('Lost DELETE response')
    return Response.json([uid])
  })
  return { calls, signTyped, personalSign, run: () => import(pathToFileURL(module).href) }
}

test('the printed SDK blocks review the order and trades before sending the pinned batch signature', async t => {
  const { calls, signTyped, personalSign, run } = await fixture(t)
  await run()
  assert.deepEqual(calls, ['order', 'trades', 'review', 'DELETE'])
  assert.equal(signTyped.mock.callCount(), 1)
  assert.equal(personalSign.mock.callCount(), 0)
})

test('the SDK fallback preserves ethsign in the DELETE body', async t => {
  const { calls, personalSign, run } = await fixture(t, { fallback: true })
  await run()
  assert.deepEqual(calls, ['order', 'trades', 'review', 'DELETE'])
  assert.equal(personalSign.mock.callCount(), 1)
})

test('a lost DELETE response is one transport attempt', async t => {
  const { calls, run } = await fixture(t, { fail: true })
  await assert.rejects(run(), /Lost DELETE response/)
  assert.deepEqual(calls, ['order', 'trades', 'review', 'DELETE'])
})

for (const [label, options, error] of [
  ['declined review', { answer: 'n' }, /Cancellation declined/],
  ['missing order', { missing: true }, error => error.response.status === 404],
]) {
  test(label + ' never signs or sends', async t => {
    const { calls, signTyped, personalSign, run } = await fixture(t, options)
    await assert.rejects(run(), error)
    assert.ok(!calls.includes('DELETE'))
    assert.equal(signTyped.mock.callCount(), 0)
    assert.equal(personalSign.mock.callCount(), 0)
  })
}
