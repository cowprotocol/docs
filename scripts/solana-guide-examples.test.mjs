import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync, writeFileSync} from 'node:fs'
import test from 'node:test'
import {SolanaTradingSdk, getSolanaSettlementProgramId} from '@cowprotocol/sdk-trading-solana'
import {decodeApproveInstruction, getAssociatedTokenAddressSync, TOKEN_PROGRAM_ID} from '@solana/spl-token'
import {Keypair, PublicKey, SystemProgram, TransactionInstruction, TransactionMessage} from '@solana/web3.js'
import bs58 from 'bs58'

// The harness copies this test and its two source guides beside the locked npm install.
function extract(guide, marker, filename) {
  const mdx = readFileSync(guide, 'utf8')
  const matches = [...mdx.matchAll(/^```js\r?\n([\s\S]*?)^```\r?$/gm)].filter(match => match[1].includes(marker))
  assert.equal(matches.length, 1, `Expected one ${marker} example in ${guide}`)
  writeFileSync(filename, matches[0][1])
}
extract('place-orders.mdx', 'function buildLimit(', 'limit.mjs')
extract('place-orders.mdx', 'function orderCpis(', 'cpi.mjs')
extract('trade-from-a-squads-vault.mdx', 'findOrderPda', 'vault-cancel.mjs')
extract('trade-from-a-squads-vault.mdx', 'const [programAddress', 'inspect-order.mjs')

const noFetch = "globalThis.fetch = () => { throw new Error('Unexpected network request in a guide fixture') }"
const preload = 'data:text/javascript,' + encodeURIComponent(noFetch)
globalThis.fetch = () => assert.fail('Unexpected network request in a guide fixture')
const {buildLimit} = await import('./limit.mjs')
const {orderCpis} = await import('./cpi.mjs')
const key = value => new PublicKey(Buffer.alloc(32, value))
const meta = (pubkey, isSigner = false, isWritable = false) => ({pubkey, isSigner, isWritable})
const seed = Buffer.from('settlement v0.5    ')
const env = 'staging'
const program = getSolanaSettlementProgramId(env)
const wsol = new PublicKey('So11111111111111111111111111111111111111112')
const usdc = new PublicKey('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v')

test('owner-funded limit orders default to fill-or-kill and allow partial fills on request', async () => {
  const sdk = new SolanaTradingSdk({env})
  const owner = Keypair.fromSeed(Buffer.alloc(32, 1)).publicKey
  const accounts = {
    ownerAddress: owner, sellTokenAddress: wsol, buyTokenAddress: usdc,
    sellTokenProgramId: TOKEN_PROGRAM_ID, buyTokenProgramId: TOKEN_PROGRAM_ID,
  }
  const validTo = 2_000_000_000
  const {order: full} = await buildLimit(sdk, accounts, validTo)
  const {order: partial} = await buildLimit(sdk, accounts, validTo, {partiallyFillable: true})
  for (const [order, partiallyFillable] of [[full, false], [partial, true]]) {
    assert.equal(order.intent.sellAmount, 1_000_000n)
    assert.equal(order.intent.buyAmount, 199_001n)
    assert.equal(order.intent.validTo, validTo)
    assert.equal(order.intent.partiallyFillable, partiallyFillable)
    assert.deepEqual(order.feePayer, owner)
    assert.deepEqual(order.instruction.keys[1], meta(owner, true, true))
  }
})

test('PDA owner delegates the sell ATA and creates the same intent with a separate rent payer', async () => {
  const custom = key(8)
  const feePayer = Keypair.fromSeed(Buffer.alloc(32, 9)).publicKey
  const rentPayer = Keypair.fromSeed(Buffer.alloc(32, 10)).publicKey
  const [owner] = PublicKey.findProgramAddressSync([Buffer.from('trade-authority'), feePayer.toBuffer()], custom)
  const [delegate] = PublicKey.findProgramAddressSync([seed], program)
  const {order} = await buildLimit(new SolanaTradingSdk({env}), {
    ownerAddress: owner, receiverAddress: owner, sellTokenAddress: wsol, buyTokenAddress: usdc,
    sellTokenProgramId: TOKEN_PROGRAM_ID, buyTokenProgramId: TOKEN_PROGRAM_ID,
  }, 2_000_000_000)
  for (const otherEnv of ['prod', undefined]) {
    assert.throws(() => orderCpis(order, rentPayer, TOKEN_PROGRAM_ID, otherEnv), /environment must match/)
  }
  const instructions = orderCpis(order, rentPayer, TOKEN_PROGRAM_ID, env)
  assert.equal(instructions.length, 2)
  const [approve, create] = instructions
  const sellAta = getAssociatedTokenAddressSync(wsol, owner, true)
  assert.ok(order.intent.buyTokenAccount.equals(getAssociatedTokenAddressSync(usdc, owner, true)))
  assert.deepEqual(approve.keys, [meta(sellAta, false, true), meta(delegate), meta(owner, true)])
  assert.equal(decodeApproveInstruction(approve).data.amount, 1_000_000n)
  assert.deepEqual(create.programId, program)
  assert.deepEqual(create.keys, [meta(owner, true), meta(rentPayer, true, true),
    meta(order.orderPda, false, true), meta(SystemProgram.programId)])
  assert.equal(create.data[0], 2)
  assert.equal(order.intent.buyAmount, 199_001n)
  assert.deepEqual(create.data, order.instruction.data)
  const uid = createHash('sha256').update(create.data.subarray(1)).digest()
  assert.equal(order.orderId, '0x' + uid.toString('hex'))
  assert.deepEqual(order.orderPda, PublicKey.findProgramAddressSync([seed, uid, Buffer.from('order')], program)[0])

  // Model the outer instruction's forwarded accounts. The PDA becomes an inner signer via invoke_signed.
  const outer = new TransactionInstruction({programId: custom, keys: [
    meta(owner), meta(rentPayer, true, true), meta(sellAta, false, true), meta(delegate),
    meta(order.orderPda, false, true), meta(TOKEN_PROGRAM_ID), meta(program), meta(SystemProgram.programId),
  ]})
  const message = new TransactionMessage({payerKey: feePayer, recentBlockhash: key(11).toBase58(),
    instructions: [outer]}).compileToV0Message()
  assert.deepEqual(message.staticAccountKeys.slice(0, message.header.numRequiredSignatures), [feePayer, rentPayer])
})

const squads = new PublicKey('SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf')
const multisig = key(7)
const vaultIndex = 7
const [vault] = PublicKey.findProgramAddressSync(
  [Buffer.from('multisig'), multisig.toBuffer(), Buffer.from('vault'), Buffer.of(vaultIndex)], squads)
const uid = Buffer.alloc(32, 4)
const [orderPda] = PublicKey.findProgramAddressSync([seed, uid, Buffer.from('order')], program)
const saved = [env, program, squads, multisig, vaultIndex, vault, '0x' + uid.toString('hex'), orderPda].map(String)

test('Squads decoder shows the reviewed approval and intent without a signer', async () => {
  const order = await new SolanaTradingSdk({env}).buildLimitOrder({
    ownerAddress: vault, receiverAddress: vault, sellTokenAddress: wsol, buyTokenAddress: usdc,
    sellTokenProgramId: TOKEN_PROGRAM_ID, buyTokenProgramId: TOKEN_PROGRAM_ID,
    sellAmount: 1_000_000n, buyAmount: 199_001n, validTo: 2_000_000_000,
    kind: 'sell', partiallyFillable: false, appData: Buffer.alloc(32),
  })
  const [approve, create] = orderCpis(order, vault, TOKEN_PROGRAM_ID, env)
  const run = approval => spawnSync(process.execPath, [
    '--import', preload, 'inspect-order.mjs', program.toBase58(),
    bs58.encode(approval), bs58.encode(create.data),
  ], {encoding: 'utf8'})
  const result = run(approve.data)
  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual(JSON.parse(result.stdout), {
    allowance: '1000000', delegate: approve.keys[1].pubkey.toBase58(),
    owner: vault.toBase58(), sellAccount: order.intent.sellTokenAccount.toBase58(),
    sellMint: wsol.toBase58(), buyAccount: order.intent.buyTokenAccount.toBase58(),
    buyMint: usdc.toBase58(), sellAmount: '1000000', buyAmount: '199001',
    validTo: 2_000_000_000, flags: 0, appData: '00'.repeat(32),
    orderUid: order.orderId, orderPda: order.orderPda.toBase58(),
  })
  const wrongTag = Buffer.from(approve.data)
  wrongTag[0] = 3
  const rejected = run(wrongTag)
  assert.equal(rejected.status, 1)
  assert.match(rejected.stderr, /Expected SPL Approve and CoW v0.5 CreateOrder/)
  assert.equal(rejected.stdout, '')
})

function runCancel(args) {
  return spawnSync(process.execPath, ['--import', preload, 'vault-cancel.mjs', ...args], {encoding: 'utf8'})
}

test('Squads cancellation emits the unsigned one-instruction proposal message', () => {
  const result = runCancel(saved)
  assert.equal(result.status, 0, result.stderr)
  const expected = Buffer.concat([
    Buffer.of(1, 1, 1, 4), // signers, writable signers, writable non-signers, key count
    vault.toBuffer(), orderPda.toBuffer(), program.toBuffer(), SystemProgram.programId.toBuffer(),
    Buffer.of(1, 2, 4, 0, 0, 1, 3), // one instruction, program index, four account indexes
    Buffer.of(1, 0, 11, 0), // u16 data length, CancelOrder discriminator, no lookups
  ])
  assert.deepEqual(result.stdout.trimEnd().split('\n'), [...expected].map(String))
})

test('Squads cancellation rejects mismatched saved addresses before emitting proposal bytes', () => {
  for (const [slot, value] of [[1, getSolanaSettlementProgramId('prod')], [4, 8], [5, key(6)], [7, key(5)]]) {
    const args = [...saved]
    args[slot] = String(value)
    const result = runCancel(args)
    assert.equal(result.status, 1)
    assert.match(result.stderr, /Saved program or order PDA|Derived vault does not match/)
    assert.equal(result.stdout, '')
  }
})
