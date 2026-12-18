import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test, { beforeEach, afterEach } from 'node:test'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { ComputeBudgetProgram, Connection, PublicKey, Keypair, SYSVAR_INSTRUCTIONS_PUBKEY, Transaction, TransactionInstruction } = require('@solana/web3.js')
const { TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID, AccountLayout, MintLayout, getAssociatedTokenAddressSync, decodeApproveInstruction } = require('@solana/spl-token')
const { SolanaTradingSdk, buildCreateOrderInstruction, encodeOrderIntent, findOrderPda, getSettlementSeed, getSolanaSettlementProgramId } = require('@cowprotocol/sdk-trading-solana')
const { keccak_256 } = require('@noble/hashes/sha3')
const bs58 = require('bs58').default
const { config, guardConfig, program, delegate, buyBuffer } = require('./dist/config')
const { createApi, quoteAndBuild, buildCreation, signAndSave, submitOnce, requireExecutionConsent, validateOrder, main, inspectWallet } = require('./dist/swap')
const { trackOrder, creationStatus, verifySettlementTransaction, validateSaved, HttpError } = require('./dist/track')
// Public deterministic fixture only. NEVER FUND.
const owner = Keypair.fromSeed(new Uint8Array(32).fill(7))
const sponsor = Keypair.fromSeed(new Uint8Array(32).fill(8))
const recent = { blockhash: new PublicKey(new Uint8Array(32).fill(9)).toBase58(), lastValidBlockHeight: 1234 }
let originalFetch, originalLog, env, dir
beforeEach(() => {
  originalFetch = globalThis.fetch; originalLog = console.log; env = { ...process.env }
  globalThis.fetch = async () => { throw new Error('Network forbidden in offline tests') }
  console.log = () => {}
  dir = mkdtempSync(path.join(tmpdir(), 'solana-example-'))
})
afterEach(() => { globalThis.fetch = originalFetch; console.log = originalLog; process.env = env; rmSync(dir, { recursive: true, force: true }) })
function response(body) {
  return { quote: { sellToken: config.sellMint, buyToken: config.buyMint, receiver: body.receiver,
    sellAmount: '990000', feeAmount: '10000', buyAmount: '200000', validTo: Math.floor(Date.now()/1000)+1200,
    appData: body.appData, appDataHash: body.appDataHash, kind: 'sell', partiallyFillable: false,
    gasAmount: '0', gasPrice: '0', sellTokenPrice: '0',
    costs: { token: config.buyMint, networkFees: '1800', buyTokenAtaCosts: '200', protocolFee: '0', total: '2000' } },
    from: body.from, expiration: new Date(Date.now()+120000).toISOString(), id: 42, verified: true, funder: sponsor.publicKey.toBase58() }
}
function fixtureApi() {
  const api = createApi()
  const calls = []
  // Mock ONLY the HTTP boundary; all quote conversion, hashing, PDAs, appData and builders are real SDK code.
  api.fetch = async (params, context) => { calls.push({ ...params, context }); assert.equal(params.path, '/api/v1/quote'); return response(params.body) }
  return { api, calls, sdk: new SolanaTradingSdk({ env: 'staging', orderBookApi: api }) }
}
async function built() { const f=fixtureApi(); return { ...f, ...await quoteAndBuild(f.sdk, owner.publicKey) } }
async function savedFixture() {
  const f=await built(); const tx=buildCreation(f.sdk,f.order,owner.publicKey,recent)
  const saved=signAndSave(tx,f.order,owner,path.join(dir,'state.json'),recent)
  return { ...f,tx,saved }
}
const status = { err:null, confirmationStatus:'finalized', confirmations:null, slot:100 }
const rpc = () => ({ getSignatureStatuses:async()=>({value:[status]}), getBlockHeight:async()=>1230,
  getParsedTransaction:async()=>{ throw new Error('Unexpected settlement lookup') } })
const terminal = (saved, kind='fulfilled', sell='1000000', buy='199000') => ({uid:saved.uid,orderPda:saved.orderPda,status:kind,executedSellAmount:sell,executedBuyAmount:buy})
const settlementSignature = bs58.encode(Buffer.alloc(64, 27))
const fixtureKey = label => new PublicKey(createHash('sha256').update(label).digest())
const u64 = value => {
  const bytes = Buffer.alloc(8)
  bytes.writeBigUInt64LE(BigInt(value))
  return bytes
}
function trade(saved, overrides = {}) {
  return {
    orderUid: saved.uid, owner: saved.owner, sellToken: saved.sellMint, buyToken: saved.buyMint,
    sellAmount: '1000000', buyAmount: '199000', txSignature: settlementSignature, instructionIndex: 1, slot: 100,
    ...overrides,
  }
}
function settledOrder(saved, { pulls = [1_000_000n], received = 199_000n, checked = false } = {}) {
  return {
    pda: new PublicKey(saved.orderPda), sell: new PublicKey(saved.sellTokenAccount), buy: new PublicKey(saved.buyTokenAccount),
    pulls, received, checked,
  }
}
function settlement(saved, { signature = settlementSignature, pairs = [[settledOrder(saved)]] } = {}) {
  const sysvar = SYSVAR_INSTRUCTIONS_PUBKEY
  const sellMint = new PublicKey(saved.sellMint)
  const buyMint = new PublicKey(saved.buyMint)
  const [, bufferBump] = PublicKey.findProgramAddressSync([getSettlementSeed('staging'), buyMint.toBuffer(), Buffer.from('buffer')], program)
  const solver = fixtureKey('solver')
  const compute = ComputeBudgetProgram.setComputeUnitLimit({ units: 400_000 })
  const instructions = [{ programId: compute.programId, accounts: [], data: bs58.encode(compute.data) }]
  for (const orders of pairs) {
    const sorted = [...orders].sort((a, b) => Buffer.compare(a.pda.toBuffer(), b.pda.toBuffer()))
    const beginIndex = instructions.length
    // A top-level instruction between the pair exercises the absolute counterpart indices.
    const finalizeIndex = beginIndex + 2
    const beginHeader = Buffer.alloc(12)
    beginHeader.writeUInt16LE(finalizeIndex, 1)
    u64(12345n).copy(beginHeader, 3) // positive auction ID has the same i64 and u64 encoding
    beginHeader[11] = sorted.length
    const finalizeHeader = Buffer.of(1, 0, 0)
    finalizeHeader.writeUInt16LE(beginIndex, 1)
    instructions.push({
      programId: program,
      accounts: [solver, sysvar, delegate, TOKEN_PROGRAM_ID, sysvar, ...sorted.flatMap(order => [
        order.pda, order.sell, order.checked ? sellMint : sysvar,
        ...order.pulls.map((_, index) => fixtureKey('pull ' + index)),
      ])],
      data: bs58.encode(Buffer.concat([
        beginHeader, Buffer.from(sorted.map(order => order.pulls.length)),
        ...sorted.flatMap(order => order.pulls.map(u64)),
      ])),
    }, {
      programId: new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'), parsed: 'fixture gap', program: 'spl-memo',
    }, {
      programId: program,
      accounts: [sysvar, delegate, TOKEN_PROGRAM_ID, sysvar, ...sorted.flatMap(order => [
        buyBuffer, order.buy, order.checked ? buyMint : sysvar,
      ])],
      data: bs58.encode(Buffer.concat([finalizeHeader, Buffer.alloc(sorted.length, bufferBump), ...sorted.map(order => u64(order.received))])),
    })
  }
  const accounts = new Map()
  for (const key of [solver, ...instructions.flatMap(ix => [...(ix.accounts ?? []), ix.programId])]) {
    accounts.set(key.toBase58(), key)
  }
  const accountKeys = [...accounts.values()].map(pubkey => ({ pubkey }))
  const balance = (account, mint, amount) => ({
    accountIndex: accountKeys.findIndex(({ pubkey }) => pubkey.toBase58() === account),
    mint, programId: TOKEN_PROGRAM_ID.toBase58(), uiTokenAmount: { amount: String(amount) },
  })
  const fills = pairs.flat().filter(order => order.pda.toBase58() === saved.orderPda)
  const spent = fills.flatMap(order => order.pulls).reduce((sum, amount) => sum + amount, 0n)
  const received = fills.reduce((sum, order) => sum + order.received, 0n)
  return {
    slot: 100,
    meta: {
      err: null,
      preTokenBalances: [balance(saved.sellTokenAccount, saved.sellMint, 2_000_000n), balance(saved.buyTokenAccount, saved.buyMint, 100n)],
      postTokenBalances: [balance(saved.sellTokenAccount, saved.sellMint, 2_000_000n - spent), balance(saved.buyTokenAccount, saved.buyMint, 100n + received)],
    },
    transaction: { signatures: [signature], message: { accountKeys, instructions } },
  }
}

function withPartialFills(saved) {
  const intent = Buffer.from(saved.intentHex, 'hex')
  intent[180] |= 1 << 2
  const uid = createHash('sha256').update(intent).digest()
  const [pda] = findOrderPda(program, uid, config.env)
  return { ...saved, intentHex: intent.toString('hex'), uid: '0x' + uid.toString('hex'), orderPda: pda.toBase58() }
}

function otherOrder(saved) {
  const sell = getAssociatedTokenAddressSync(new PublicKey(saved.sellMint), sponsor.publicKey)
  const buy = getAssociatedTokenAddressSync(new PublicKey(saved.buyMint), sponsor.publicKey)
  const intent = Buffer.from(saved.intentHex, 'hex')
  sponsor.publicKey.toBuffer().copy(intent)
  sell.toBuffer().copy(intent, 32)
  buy.toBuffer().copy(intent, 96)
  const uid = createHash('sha256').update(intent).digest()
  const [pda] = findOrderPda(program, uid, config.env)
  return {
    ...saved, intentHex: intent.toString('hex'), uid: '0x' + uid.toString('hex'), orderPda: pda.toBase58(),
    owner: sponsor.publicKey.toBase58(), sellTokenAccount: sell.toBase58(), buyTokenAccount: buy.toBase58(),
  }
}

test('cluster guard uses full mainnet-beta genesis hash and pinned staging version',()=>{
  assert.equal(config.genesisHash,'5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d')
  guardConfig(config.genesisHash)
  assert.throws(()=>guardConfig('devnet'),/mainnet-beta/)
  assert.equal(program.toBase58(),'EzHqcdJssenE2R8xogJ8wpL66PRQet9M6ubpsX4QxpPb')
  assert.equal(Buffer.from(getSettlementSeed('staging')).toString(),'settlement v0.5    ')
})
test('read-only SDK quote constructs real order, net costs and slippage without any signer',async()=>{
  const {order,quote,calls}=await built()
  assert.equal(calls.length,1); assert.equal(calls[0].body.sellAmountBeforeFee,'1000000')
  assert.equal(calls[0].context.env,'staging')
  assert.equal(order.intent.sellAmount,1000000n); assert.equal(order.intent.buyAmount,199000n)
  assert.equal(quote.quoteResults.amountsAndCosts.afterPartnerFees.buyAmount, 200000n)
  assert.ok(order.intent.sellTokenAccount.equals(getAssociatedTokenAddressSync(new PublicKey(config.sellMint), owner.publicKey, false, TOKEN_PROGRAM_ID)))
  assert.ok(order.intent.buyTokenAccount.equals(getAssociatedTokenAddressSync(new PublicKey(config.buyMint), owner.publicKey, false, TOKEN_PROGRAM_ID)))
  assert.equal(quote.solanaQuote.costs.total,'2000')
  assert.equal(order.feePayer.toBase58(),owner.publicKey.toBase58()) // funder in quote never silently changes flow
  assert.equal(order.instruction.data.length,214); assert.equal(order.instruction.data[0],2)
  assert.equal(order.instruction.data[181],0) // flags byte at intent offset 180: v0.5 removes on-chain bit
  assert.deepEqual(order.instruction.data.subarray(1),Buffer.from(encodeOrderIntent(order.intent)))
})
test('manual 213-byte protocol encoding independently matches SDK UID/PDA and appData hash',async()=>{
  const {order}=await built(); const i=order.intent; const b=Buffer.alloc(213)
  ;[i.owner,i.sellTokenAccount,i.sellMint,i.buyTokenAccount,i.buyMint].forEach((k,n)=>k.toBuffer().copy(b,n*32))
  b.writeBigUInt64LE(1000000n,160); b.writeBigUInt64LE(199000n,168); b.writeUInt32LE(i.validTo,176)
  b[180]=0; Buffer.from(keccak_256(Buffer.from(order.appDataInfo.fullAppData))).copy(b,181)
  assert.deepEqual(Buffer.from(encodeOrderIntent(i)),b)
  assert.equal(order.orderId,'0x'+createHash('sha256').update(b).digest('hex'))
  assert.equal(order.appDataInfo.appDataKeccak256,'0x'+b.subarray(181).toString('hex'))
  const expected=PublicKey.findProgramAddressSync([Buffer.from('settlement v0.5    '),createHash('sha256').update(b).digest(),Buffer.from('order')],program)[0]
  assert.ok(order.orderPda.equals(expected))
})
test('real SPL approval names state PDA and exact amount; creation authenticates owner/rent payer',async()=>{
  const {sdk,order}=await built(); const tx=buildCreation(sdk,order,owner.publicKey,recent)
  const approval=decodeApproveInstruction(tx.instructions[0])
  assert.ok(approval.keys.delegate.pubkey.equals(delegate)); assert.equal(approval.data.amount,1000000n)
  assert.ok(approval.keys.account.pubkey.equals(order.intent.sellTokenAccount)); assert.ok(tx.instructions[0].programId.equals(TOKEN_PROGRAM_ID))
  assert.deepEqual(order.instruction.keys.map(k=>[k.isSigner,k.isWritable]),[[true,false],[true,true],[false,true],[false,false]])
  assert.ok(tx.instructions[1].programId.equals(program))
})
test('sign/save persists actual signature and identifiers before submission and refuses overwrite',async()=>{
  const {tx,order,saved}=await savedFixture()
  assert.ok(tx.verifySignatures()); assert.equal(bs58.encode(tx.signature),saved.signature)
  assert.deepEqual(JSON.parse(readFileSync(path.join(dir,'state.json'),'utf8')),saved)
  assert.equal(saved.uid,order.orderId); validateSaved(saved)
  assert.throws(()=>signAndSave(tx,order,owner,path.join(dir,'state.json'),recent),/exists/)
  const decoded=Transaction.from(tx.serialize()); decoded.instructions[1].data[170]^=1
  assert.equal(decoded.verifySignatures(),false)
  assert.throws(()=>signAndSave(tx,order,sponsor,path.join(dir,'other.json'),recent),/key/)
})
test('ambiguous RPC broadcast performs one attempt and resumes same saved identifiers',async()=>{
  const {tx,saved}=await savedFixture(); let sends=0, confirms=0
  await submitOnce({sendRawTransaction:async(bytes,opts)=>{sends++;assert.equal(opts.maxRetries,0);assert.equal(bs58.encode(Transaction.from(bytes).signature),saved.signature);throw new Error('lost response')},confirmTransaction:async()=>{confirms++}},tx,saved)
  assert.equal(sends,1); assert.equal(confirms,0)
  const resumed=JSON.parse(readFileSync(path.join(dir,'state.json'),'utf8'))
  const result=await trackOrder(rpc(),{getOrder:async()=>terminal(saved,'expired','0','0'),getTrades:async()=>[]},resumed,{attempts:1})
  assert.equal(result.status,'expired'); assert.equal(sends,1)
})
test('confirmation error/expiry reconciles status without rebuilding transaction',async()=>{
  const {tx,saved}=await savedFixture(); let sends=0
  await submitOnce({sendRawTransaction:async()=>{sends++;return saved.signature},confirmTransaction:async()=>{throw new Error('blockheight exceeded')}},tx,saved)
  assert.equal(sends,1); assert.equal(await creationStatus(rpc(),saved),'confirmed')
  const unknown={...rpc(),getSignatureStatuses:async()=>({value:[null]}),getBlockHeight:async()=>9999}
  assert.equal(await creationStatus(unknown,saved),'expired-or-unknown')
  await assert.rejects(creationStatus({...rpc(),getSignatureStatuses:async()=>({value:[{err:{InstructionError:[0,'failure']}}]})},saved),/failed/)
})
test('tracking retries indexing and rate limiting, retains partial fills and waits for all records',async()=>{
  const {saved}=await savedFixture(); let calls=0, tradeCalls=0, finalCalls=0; const pauses=[]
  const api={getOrder:async()=>{calls++;if(calls===1)throw new HttpError(404);if(calls===2)throw new HttpError(429);return terminal(saved,calls===3?'open':'fulfilled',calls===3?'500000':'1000000',calls===3?'99500':'199000')},getTrades:async()=>++tradeCalls===1?[]:[trade(saved)]}
  const conn={...rpc(),getParsedTransaction:async(sig,opts)=>{finalCalls++;assert.equal(opts.commitment,'finalized');return settlement(saved)}}
  assert.equal((await trackOrder(conn,api,saved,{attempts:5,pause:async n=>pauses.push(n)})).status,'fulfilled')
  assert.equal(finalCalls,1); assert.equal(tradeCalls,2); assert.deepEqual(pauses,[5000,10000,20000,30000])
})
test('persistent 404 remains unknown; permanent HTTP error stops',async()=>{
  const {saved}=await savedFixture();let calls=0
  await assert.rejects(trackOrder(rpc(),{getOrder:async()=>{calls++;throw new HttpError(404)}},saved,{attempts:2,pause:async()=>{}}),/paused/)
  assert.equal(calls,2)
  await assert.rejects(trackOrder(rpc(),{getOrder:async()=>{throw new HttpError(403)}},saved,{attempts:2}),/403/)
})
test('settlement requires successful finalized transaction, matching program/PDA and exact token deltas',async()=>{
  const {saved}=await savedFixture();verifySettlementTransaction(settlement(saved),saved,[trade(saved)])
  const wrongProgram=settlement(saved);wrongProgram.transaction.message.instructions[1].programId=owner.publicKey
  assert.throws(()=>verifySettlementTransaction(wrongProgram,saved,[trade(saved)]),/instruction/)
  const wrongBalance=settlement(saved);wrongBalance.meta.postTokenBalances[1].uiTokenAmount.amount='198100'
  assert.throws(()=>verifySettlementTransaction(wrongBalance,saved,[trade(saved)]),/deltas/)
  const failed=settlement(saved);failed.meta.err={InstructionError:[]}
  assert.throws(()=>verifySettlementTransaction(failed,saved,[trade(saved)]),/failed/)
  assert.throws(()=>verifySettlementTransaction(null,saved,[trade(saved)]),/missing/)
})

test('legacy and version-0 receipts pass the full verifier; unsupported receipt versions stay pending', async () => {
  const {saved} = await savedFixture()
  const tx = settlement(saved)
  for (const version of [undefined, 'legacy', 0]) {
    verifySettlementTransaction({...tx, version}, saved, [trade(saved)])
  }
  for (const version of [1, 2]) {
    assert.throws(() => verifySettlementTransaction({...tx, version}, saved, [trade(saved)]), /verification pending.*unsupported transaction version/)
  }
})

for (const response of [
  {name: 'RPC error -32015', body: {error: {code: -32015, message: 'Transaction version (1) is not supported by the requesting client.'}}},
  {name: 'RPC result outside requested version range', body: {result: {version: 1, slot: 100, meta: null,
    transaction: {signatures: [settlementSignature], message: {accountKeys: [], instructions: [], recentBlockhash: recent.blockhash}}}}},
]) test(response.name + ' pauses once with the settlement signature and saved journal intact', async () => {
  const {saved} = await savedFixture()
  const logs = []
  let reads = 0
  const connection = new Connection('https://fixture.invalid', {fetch: async (_, request) => {
    const {method, id, params} = JSON.parse(request.body)
    reads++
    assert.equal(method, 'getTransaction')
    assert.deepEqual(params, [settlementSignature, {encoding: 'jsonParsed', commitment: 'finalized', maxSupportedTransactionVersion: 0}])
    return Response.json({jsonrpc: '2.0', id, ...response.body})
  }})
  const result = trackOrder({...rpc(), getParsedTransaction: connection.getParsedTransaction.bind(connection)},
    {getOrder: async () => terminal(saved), getTrades: async () => [trade(saved)]}, saved,
    {attempts: 3, pause: async () => assert.fail('Repeating this version is ineffective'), log: entry => logs.push(entry)})
  await assert.rejects(result, error => error.message.includes(settlementSignature) && /verification pending.*unsupported transaction version/.test(error.message))
  assert.equal(reads, 1)
  assert.equal(logs.some(entry => entry.terminal), false)
  assert.deepEqual(JSON.parse(readFileSync(path.join(dir, 'state.json'), 'utf8')), saved)
})

test('settlement pairs each sorted order group with its own push and sums repeated pulls', async () => {
  const { saved } = await savedFixture()
  const other = otherOrder(saved)
  const pairs = [[
    settledOrder(saved, { pulls: [870_000n, 100_000n, 30_000n], checked: true }),
    settledOrder(other, { pulls: [700_000n, 300_000n], received: 245_000n }),
  ]]
  verifySettlementTransaction(settlement(saved, { pairs }), saved, [trade(saved, { slot: null })])
  verifySettlementTransaction(settlement(other, { pairs }), other, [trade(other, { buyAmount: '245000' })])
  const wrongPush = settlement(saved, { pairs })
  const pushAccounts = wrongPush.transaction.message.instructions[3].accounts
  const firstRecipient = pushAccounts[5]
  pushAccounts[5] = pushAccounts[8]
  pushAccounts[8] = firstRecipient
  assert.throws(() => verifySettlementTransaction(wrongPush, saved, [trade(saved)]), /saved buy account/)
})

test('multiple pairs use absolute indices and individual amounts even when the transaction totals match', async () => {
  const saved = withPartialFills((await savedFixture()).saved)
  const pairs = [
    [settledOrder(saved, { pulls: [250_000n, 150_000n], received: 80_000n })],
    [settledOrder(saved, { pulls: [600_000n], received: 120_000n })],
  ]
  const tx = settlement(saved, { pairs })
  const fills = [
    trade(saved, { instructionIndex: 1, sellAmount: '400000', buyAmount: '80000' }),
    trade(saved, { instructionIndex: 4, sellAmount: '600000', buyAmount: '120000' }),
  ]
  verifySettlementTransaction(tx, saved, fills)
  for (const wrongFills of [
    [{ ...fills[0], sellAmount: '400001' }, { ...fills[1], sellAmount: '599999' }],
    [{ ...fills[0], buyAmount: '80001' }, { ...fills[1], buyAmount: '119999' }],
  ]) {
    assert.throws(() => verifySettlementTransaction(tx, saved, wrongFills), /amounts do not match/)
  }
  for (const instructionIndex of [0, 2, 3, 7, -1, 1.5]) {
    assert.throws(() => verifySettlementTransaction(tx, saved, [{ ...fills[0], instructionIndex }]), /BeginSettle/)
  }
})

test('settlement rejects misplaced accounts, incomplete layouts and nonreciprocal counterparts', async () => {
  const { saved } = await savedFixture()
  const editData = (ix, update) => { ix.data = bs58.encode(update(Buffer.from(bs58.decode(ix.data)))) }
  const writeIndex = (ix, index) => editData(ix, data => { data.writeUInt16LE(index, 1); return data })
  const putOrderInDestination = ([, begin]) => {
    begin.accounts[8] = begin.accounts[5]
    begin.accounts[5] = fixtureKey('wrong order')
  }
  for (const [mutate, error] of [
    [putOrderInDestination, /saved order PDA/],
    [([, begin]) => { begin.accounts[6] = fixtureKey('wrong sell ATA') }, /saved sell account/],
    [([, begin]) => { begin.accounts[7] = fixtureKey('wrong mint') }, /saved sell account and mint/],
    [([, begin]) => { begin.data = '0' }, /base58/],
    [([, begin]) => editData(begin, data => data.subarray(0, 11)), /Truncated BeginSettle/],
    [([, begin]) => editData(begin, data => data.subarray(0, -1)), /pull data or accounts/],
    [([, begin]) => editData(begin, data => { data[12]++; return data }), /pull data or accounts/],
    [([, begin]) => { begin.accounts.pop() }, /pull data or accounts/],
    [([, begin]) => writeIndex(begin, 2), /top-level FinalizeSettle/],
    [([, begin]) => writeIndex(begin, 7), /top-level FinalizeSettle/],
    [([, begin]) => writeIndex(begin, 1), /must follow/],
    [([, , , finalize]) => { finalize.programId = fixtureKey('wrong program') }, /top-level FinalizeSettle/],
    [([, , , finalize]) => editData(finalize, data => { data[0] = 0; return data }), /FinalizeSettle instruction data/],
    [([, , , finalize]) => writeIndex(finalize, 0), /different BeginSettle/],
    [([, , , finalize]) => editData(finalize, data => data.subarray(0, -9)), /push data or accounts/],
    [([, , , finalize]) => { finalize.accounts.pop() }, /push data or accounts/],
    [([, , , finalize]) => { finalize.accounts[4] = fixtureKey('wrong buffer') }, /saved buy account, mint and buffer/],
    [([, , , finalize]) => { finalize.accounts[1] = fixtureKey('wrong state') }, /sysvar or state PDA mismatch/],
  ]) {
    const tx = settlement(saved)
    mutate(tx.transaction.message.instructions)
    assert.throws(() => verifySettlementTransaction(tx, saved, [trade(saved)]), error)
  }
  const tx = settlement(saved)
  assert.throws(() => verifySettlementTransaction(tx, saved, [trade(saved, { txSignature: saved.signature })]), /signature mismatch/)
  assert.throws(() => verifySettlementTransaction(tx, saved, [trade(saved, { slot: 101 })]), /slot mismatch/)
  tx.meta.postTokenBalances = []
  assert.throws(() => verifySettlementTransaction(tx, saved, [trade(saved)]), /Missing token balance/)
})
test('cancelled partial fills still require settlement verification',async()=>{
  const saved = withPartialFills((await savedFixture()).saved)
  let verified = 0
  const tx = settlement(saved, { pairs: [[settledOrder(saved, { pulls: [500_000n], received: 99_500n })]] })
  const conn={...rpc(),getParsedTransaction:async()=>{verified++;return tx}}
  assert.equal((await trackOrder(conn,{getOrder:async()=>terminal(saved,'cancelled','500000','99500'),getTrades:async()=>[{...trade(saved),sellAmount:'500000',buyAmount:'99500'}]},saved,{attempts:1})).status,'cancelled')
  assert.equal(verified,1)
})
test('stale quote, wrong budget, saved environment/UID/PDA and missing consent stop',async()=>{
  const {quote,order}=await built()
  assert.throws(()=>validateOrder(quote,{...order,intent:{...order.intent,sellAmount:1n}},owner.publicKey),/budget/)
  assert.throws(()=>validateOrder(quote,{...order,intent:{...order.intent,buyAmount:1n}},owner.publicKey),/minimum/)
  assert.throws(()=>validateOrder(quote,order,owner.publicKey,Date.now()+9999999),/expired/)
  assert.throws(()=>requireExecutionConsent(true,false),/ack-real-assets/)
  assert.throws(()=>requireExecutionConsent(false,true),/accompany/)
  const {saved}=await savedFixture()
  for(const patch of [{environment:'prod'},{uid:'0x'+'00'.repeat(32)},{orderPda:owner.publicKey.toBase58()},{owner:sponsor.publicKey.toBase58()}])assert.throws(()=>validateSaved({...saved,...patch}))
})
test('sponsored builder separates signatures; real SDK POST uses partiallySignedTx/quoteId without RPC fallback',async()=>{
  const {quote,api}=await built(); const order=await quote.buildOrder(undefined,{sponsor:sponsor.publicKey})
  assert.ok(order.feePayer.equals(sponsor.publicKey));assert.ok(order.instruction.keys[1].pubkey.equals(sponsor.publicKey))
  const tx=new Transaction({feePayer:sponsor.publicKey,...recent}).add(order.instruction);tx.partialSign(owner)
  assert.equal(tx.signatures.find(s=>s.publicKey.equals(sponsor.publicKey)).signature,null)
  assert.ok(tx.signatures.find(s=>s.publicKey.equals(owner.publicKey)).signature)
  assert.throws(()=>tx.serialize(),/Signature/)
  const base64=tx.serialize({requireAllSignatures:false}).toString('base64');let posts=0
  api.fetch=async params=>{posts++;assert.equal(params.path,'/api/v1/orders');assert.deepEqual(params.body,{partiallySignedTx:base64,quoteId:42});return order.orderId}
  assert.equal(await quote.postSponsoredOrder(base64),order.orderId);assert.equal(posts,1)
  // This proves SDK wire construction, not live sponsorship acceptance.
})

function tokenAccount(mint, authority, amount, delegated = null) {
  const data=Buffer.alloc(AccountLayout.span)
  AccountLayout.encode({mint:new PublicKey(mint),owner:authority,amount,delegateOption:delegated?1:0,delegate:delegated??PublicKey.default,state:1,isNativeOption:0,isNative:0n,delegatedAmount:delegated?amount:0n,closeAuthorityOption:0,closeAuthority:PublicKey.default},data)
  return {data,owner:TOKEN_PROGRAM_ID,executable:false,lamports:2039280}
}
test('actual SPL account decoding guards delegate replacement, balance and missing buffer',async()=>{
  const sell=tokenAccount(config.sellMint,owner.publicKey,config.amount)
  const buy=tokenAccount(config.buyMint,owner.publicKey,0n)
  const buffer=tokenAccount(config.buyMint,delegate,0n)
  const accounts=[sell,buy,buffer]
  const addresses=[getAssociatedTokenAddressSync(new PublicKey(config.sellMint),owner.publicKey),getAssociatedTokenAddressSync(new PublicKey(config.buyMint),owner.publicKey),buyBuffer]
  const connection={getMultipleAccountsInfo:async keys=>{
    assert.deepEqual(keys.map(key=>key.toBase58()), addresses.map(key=>key.toBase58()))
    return accounts
  }}
  await inspectWallet(connection,owner.publicKey,true)
  accounts[0]=tokenAccount(config.sellMint,owner.publicKey,config.amount,sponsor.publicKey)
  await assert.rejects(inspectWallet(connection,owner.publicKey,true),/different delegate/)
  accounts[0]=tokenAccount(config.sellMint,owner.publicKey,0n)
  await assert.rejects(inspectWallet(connection,owner.publicKey,true),/balances/)
  accounts[0]={...sell,owner:TOKEN_2022_PROGRAM_ID}
  await assert.rejects(inspectWallet(connection,owner.publicKey,true),{name:'TokenInvalidAccountOwnerError'})
  accounts[0]=null
  await assert.rejects(inspectWallet(connection,owner.publicKey,true),{message:`Missing sell ATA ${addresses[0].toBase58()}.`})
  accounts[0]=sell;accounts[2]=null
  await assert.rejects(inspectWallet(connection,owner.publicKey,true),{message:`Missing buy buffer ${buyBuffer.toBase58()}.`})
})

function configureCli(state) {
  process.env.RPC_URL = 'https://rpc.invalid'
  process.env.OWNER_ADDRESS = owner.publicKey.toBase58()
  process.env.STATE_FILE = state
  delete process.env.API_BEARER_TOKEN
}

function mockCliTransport({ onApi, onRpc, walletAccounts = [null, null, null] }) {
  const context = { slot: 100 }
  const wireAccount = ({ data, owner, executable, lamports }) => ({
    data: [data.toString('base64'), 'base64'], owner: owner.toBase58(), executable, lamports, rentEpoch: 0,
  })
  globalThis.fetch = async (url, init) => {
    if (String(url).startsWith(config.apiBase)) {
      const result = await onApi(String(url).slice(config.apiBase.length), init)
      return Response.json(result)
    }
    assert.equal(String(url), 'https://rpc.invalid')
    const request = JSON.parse(init.body)
    let result
    if (request.method === 'getGenesisHash') result = config.genesisHash
    else if (request.method === 'getMultipleAccounts') {
      result = { context, value: request.params[0][0] === program.toBase58()
        ? [wireAccount({data:Buffer.alloc(36),owner:PublicKey.default,executable:true,lamports:1}),
           wireAccount({data:Buffer.alloc(129),owner:program,executable:false,lamports:1})]
        : walletAccounts.map(account => account ? wireAccount(account) : null) }
    } else if (request.method === 'getAccountInfo' && [config.sellMint, config.buyMint].includes(request.params[0])) {
      const data = Buffer.alloc(MintLayout.span)
      MintLayout.encode({mintAuthorityOption:0,mintAuthority:PublicKey.default,supply:10000000n,decimals:request.params[0]===config.sellMint?9:6,isInitialized:true,freezeAuthorityOption:0,freezeAuthority:PublicKey.default},data)
      result = { context, value: wireAccount({data,owner:TOKEN_PROGRAM_ID,executable:false,lamports:1}) }
    } else result = await onRpc(request)
    return Response.json({ jsonrpc: '2.0', id: request.id, result })
  }
}

test('default CLI displays expected output and protected minimum without using a key or writing state',async()=>{
  const state = path.join(dir, 'new-state.json')
  const logs = []
  console.log = value => logs.push(value)
  configureCli(state)
  process.env.SOLANA_SECRET_KEY_FILE = '/path/that/must/not/be/opened'
  mockCliTransport({
    onApi(route, init) {
      assert.equal(route, '/api/v1/quote')
      assert.equal(init.method, 'POST')
      const quoted = response(JSON.parse(init.body))
      quoted.quote.buyAmount = '200001'
      return quoted
    },
    onRpc(request) { assert.fail('Unexpected RPC method ' + request.method) },
  })
  await main([])
  const review = logs.find(entry => entry?.uid)
  assert.equal(review.expectedBuyAmount, '200001')
  assert.equal(review.minimumBuyAmount, '199001')
  assert.equal(review.sellAmount, '1000000')
  assert.equal(review.selectedFlow, 'user-funded')
  assert.equal(review.funder, sponsor.publicKey.toBase58())
  assert.throws(()=>readFileSync(state),/ENOENT/)
})

test('owner-funded CLI journals the exact signed order before one RPC send and resumes without a key', async () => {
  const state = path.join(dir, 'owner-funded.json')
  const key = path.join(dir, 'fixture-key.json')
  configureCli(state)
  writeFileSync(key, JSON.stringify(Array.from(owner.secretKey)), { mode: 0o600 })
  process.env.SOLANA_SECRET_KEY_FILE = key
  let saved, send, quoted, upload
  let sends = 0, indexedReads = 0
  mockCliTransport({
    walletAccounts: [
      tokenAccount(config.sellMint, owner.publicKey, config.amount),
      tokenAccount(config.buyMint, owner.publicKey, 0n),
      tokenAccount(config.buyMint, delegate, 0n),
    ],
    onApi(route, init) {
      if (route === '/api/v1/quote' && init.method === 'POST' && !quoted) {
        quoted = JSON.parse(init.body)
        return response(quoted)
      }
      if (route === '/api/v1/app_data/' + quoted.appDataHash && init.method === 'PUT' && !upload) {
        upload = JSON.parse(init.body).fullAppData
        return quoted.appDataHash
      }
      assert.equal(init.method ?? 'GET', 'GET')
      if (route === '/api/v1/orders/' + saved.uid) {
        indexedReads++
        return terminal(saved, 'expired', '0', '0')
      }
      assert.equal(route, '/api/v2/trades?orderUid=' + saved.uid + '&offset=0&limit=100')
      return []
    },
    onRpc({ method, params }) {
      const contextual = value => ({ context: { slot: 100 }, value })
      switch (method) {
        case 'getAccountInfo': return contextual(null)
        case 'getLatestBlockhash': return contextual(recent)
        case 'getFeeForMessage': return contextual(5_000)
        case 'getMinimumBalanceForRentExemption': return 2_000_000
        case 'getBalance': return contextual(3_000_000)
        case 'sendTransaction':
          sends++
          saved = JSON.parse(readFileSync(state, 'utf8'))
          send = params
          throw new TypeError('Lost mock RPC response')
        case 'getSignatureStatuses':
          assert.deepEqual(params[0], [saved.signature])
          return contextual([status])
        default: assert.fail('Unexpected RPC method ' + method)
      }
    },
  })
  await main(['--execute-user-funded', '--ack-real-assets'])
  assert.equal(upload, quoted.appData)
  assert.equal(send[1].maxRetries, 0)
  const transaction = Transaction.from(Buffer.from(send[0], 'base64'))
  const [approval, create] = transaction.instructions
  assert.ok(transaction.verifySignatures())
  assert.ok(transaction.feePayer.equals(owner.publicKey))
  assert.equal(bs58.encode(transaction.signature), saved.signature)
  const decodedApproval = decodeApproveInstruction(approval)
  assert.ok(decodedApproval.keys.delegate.pubkey.equals(delegate))
  assert.equal(decodedApproval.keys.account.pubkey.toBase58(), saved.sellTokenAccount)
  assert.equal(decodedApproval.data.amount, config.amount)
  assert.ok(create.keys[1].pubkey.equals(owner.publicKey))
  assert.equal(create.keys[2].pubkey.toBase58(), saved.orderPda)
  assert.equal(create.data.subarray(1).toString('hex'), saved.intentHex)
  validateSaved(saved)

  rmSync(key)
  delete process.env.OWNER_ADDRESS
  await main([])
  assert.equal(sends, 1)
  assert.equal(indexedReads, 2)
  assert.deepEqual(JSON.parse(readFileSync(state, 'utf8')), saved)
})
test('actual SDK order-book transport is configured for one sponsored POST attempt',async()=>{
  let calls=0
  globalThis.fetch=async(url,init)=>{calls++;assert.equal(String(url),config.apiBase+'/api/v1/orders');assert.equal(JSON.parse(init.body).partiallySignedTx,'fixture');throw new TypeError('offline lost response')}
  await assert.rejects(createApi().sendSolanaOrder({partiallySignedTx:'fixture',quoteId:42}),/offline/)
  assert.equal(calls,1)
})
test('actual web3 RPC transport does not retry an ambiguous send',async()=>{
  const {createConnection}=require('./dist/swap');let calls=0
  globalThis.fetch=async(url,init)=>{calls++;const req=JSON.parse(init.body);assert.equal(req.method,'sendTransaction');assert.equal(req.params[1].maxRetries,0);throw new TypeError('offline timeout')}
  const connection=createConnection('https://rpc.invalid')
  const {tx}=await savedFixture()
  await assert.rejects(connection.sendRawTransaction(tx.serialize(),{maxRetries:0}),/offline timeout/)
  assert.equal(calls,1)
})

test('fulfilled status cannot hide a short execution or violated signed minimum',async()=>{
  const {saved}=await savedFixture()
  const api={getOrder:async()=>terminal(saved,'fulfilled','1000000','190000'),getTrades:async()=>[{...trade(saved),buyAmount:'190000'}]}
  await assert.rejects(trackOrder(rpc(),api,saved,{attempts:1}),/signed sell target and buy minimum/)
})

test('finalized lookup null then visible retries without changing or resubmitting saved order',async()=>{
  const {saved}=await savedFixture();const before=readFileSync(path.join(dir,'state.json'),'utf8')
  let lookups=0;const pauses=[];const logs=[]
  const connection={...rpc(),getParsedTransaction:async(signature,options)=>{
    assert.equal(signature,settlementSignature);assert.deepEqual(options,{commitment:'finalized',maxSupportedTransactionVersion:0})
    return ++lookups===1?null:settlement(saved)
  },sendRawTransaction:async()=>assert.fail('Tracking must not send')}
  const api={getOrder:async uid=>{assert.equal(uid,saved.uid);return terminal(saved)},getTrades:async()=>[trade(saved)]}
  const result=await trackOrder(connection,api,Object.freeze(saved),{attempts:2,pause:async n=>pauses.push(n),log:value=>logs.push(value)})
  assert.equal(result.status,'fulfilled');assert.equal(lookups,2);assert.deepEqual(pauses,[5000])
  assert.equal(logs.filter(v=>v.terminal).length,1)
  assert.equal(readFileSync(path.join(dir,'state.json'),'utf8'),before)
})
test('persistent null finalized lookups exhaust bounded budget without reporting success',async()=>{
  const {saved}=await savedFixture();let lookups=0;const pauses=[];const logs=[]
  const connection={...rpc(),getParsedTransaction:async()=>{lookups++;return null},sendRawTransaction:async()=>assert.fail('Tracking must not send')}
  const api={getOrder:async()=>terminal(saved),getTrades:async()=>[trade(saved)]}
  await assert.rejects(trackOrder(connection,api,saved,{attempts:3,pause:async n=>pauses.push(n),log:value=>logs.push(value)}),/Tracking paused/)
  assert.equal(lookups,3);assert.deepEqual(pauses,[5000,10000]);assert.equal(logs.some(v=>v.terminal),false)
  assert.deepEqual(JSON.parse(readFileSync(path.join(dir,'state.json'),'utf8')),saved)
})
test('null visibility never masks definitive failed or mismatched settlement evidence',async()=>{
  const saved = withPartialFills((await savedFixture()).saved)
  const otherSignature=bs58.encode(new Uint8Array(64).fill(9))
  const fills=[{...trade(saved),sellAmount:'500000',buyAmount:'99500'},
    {...trade(saved),txSignature:otherSignature,sellAmount:'500000',buyAmount:'99500'}]
  const mutations=[
    tx=>{tx.meta.err={InstructionError:[0,'failed']}},
    tx=>{tx.transaction.message.instructions[1].programId=owner.publicKey},
    tx=>{tx.transaction.message.instructions[1].accounts[5]=owner.publicKey},
    tx=>{tx.meta.postTokenBalances[1].uiTokenAmount.amount='99599'},
    tx=>{tx.meta=null},
  ]
  for(const mutate of mutations) {
    const tx = settlement(saved, { signature: otherSignature, pairs: [[settledOrder(saved, { pulls: [500_000n], received: 99_500n })]] })
    mutate(tx)
    let lookups=0;let pauses=0
    const connection={...rpc(),getParsedTransaction:async signature=>{lookups++;return signature===settlementSignature?null:tx}}
    await assert.rejects(trackOrder(connection,{getOrder:async()=>terminal(saved),getTrades:async()=>fills},saved,{attempts:3,pause:async()=>{pauses++}}),/failed|instruction|deltas|missing|saved order PDA/)
    assert.equal(lookups,2);assert.equal(pauses,0)
  }
})
