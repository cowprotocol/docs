import { closeSync, existsSync, fsyncSync, openSync, readFileSync, writeFileSync } from 'node:fs'
import { Connection, Keypair, PublicKey, Transaction } from '@solana/web3.js'
import { getAssociatedTokenAddressSync, getMint, unpackAccount } from '@solana/spl-token'
import { OrderBookApi, OrderKind } from '@cowprotocol/sdk-order-book'
import { SupportedChainId } from '@cowprotocol/sdk-config'
import { encodeOrderIntent, SolanaTradingSdk, type SolanaQuoteAndPost, type SolanaSwapOrder } from '@cowprotocol/sdk-trading-solana'
import bs58 from 'bs58'
import { buyBuffer, config, delegate, guardConfig, program, ExampleError } from './config'
import { type SavedOrder, trackOrder, trackingApi, validateSaved } from './track'

export const createApi = (bearerToken?: string) => new OrderBookApi({ chainId: SupportedChainId.SOLANA, env: config.env, bearerToken, backoffOpts: { numOfAttempts: 1 } })
export const createConnection = (rpcUrl: string) => new Connection(rpcUrl, { fetch: globalThis.fetch, commitment: 'confirmed', disableRetryOnRateLimit: true, confirmTransactionInitialTimeout: 60_000 })
export function requireExecutionConsent(execute: boolean, acknowledge: boolean) {
  if (execute && !acknowledge) throw new ExampleError('Execution requires --ack-real-assets: staging spends real mainnet-beta assets.')
  if (!execute && acknowledge) throw new ExampleError('--ack-real-assets must accompany --execute-user-funded.')
}
export async function quoteAndBuild(sdk: SolanaTradingSdk, owner: PublicKey) {
  const quote = await sdk.getQuote({
    ownerAddress: owner, receiverAddress: owner,
    sellTokenAddress: config.sellMint, sellTokenDecimals: config.sellDecimals,
    buyTokenAddress: config.buyMint, buyTokenDecimals: config.buyDecimals,
    sellTokenProgramId: config.sellTokenProgramId, buyTokenProgramId: config.buyTokenProgramId,
    amount: config.amount, kind: OrderKind.SELL, partiallyFillable: false,
    slippageBps: config.slippageBps, validForSeconds: config.validForSeconds, appCode: config.appCode,
  })
  const order = await quote.buildOrder()
  validateOrder(quote, order, owner)
  return { quote, order }
}
export function validateOrder(quote: SolanaQuoteAndPost, order: SolanaSwapOrder, owner: PublicKey, now = Date.now()) {
  const intent = order.intent
  const { amountsToSign } = quote.quoteResults.amountsAndCosts
  const sellAta = getAssociatedTokenAddressSync(intent.sellMint, owner, false, config.sellTokenProgramId)
  const buyAta = getAssociatedTokenAddressSync(intent.buyMint, owner, false, config.buyTokenProgramId)
  if (!order.feePayer.equals(owner) || !intent.owner.equals(owner) || !intent.sellMint.equals(new PublicKey(config.sellMint)) ||
      !intent.buyMint.equals(new PublicKey(config.buyMint)) || !intent.sellTokenAccount.equals(sellAta) ||
      !intent.buyTokenAccount.equals(buyAta) || intent.sellAmount !== config.amount || intent.sellAmount !== amountsToSign.sellAmount ||
      intent.buyAmount <= 0n || intent.buyAmount !== amountsToSign.buyAmount ||
      intent.kind !== OrderKind.SELL || intent.partiallyFillable || !order.instruction.programId.equals(program)) {
    throw new ExampleError('Order changed the pinned owner-funded token flow, sell budget or buy minimum.')
  }
  const expiration = Date.parse(quote.quoteResults.quoteResponse.expiration)
  if (!Number.isFinite(expiration) || expiration <= now || intent.validTo < Math.floor(now / 1000) + 120) throw new ExampleError('Quote/order expired or too close to expiry; re-quote before signing.')
  if (!order.appDataInfo?.fullAppData || !order.appDataInfo.appDataKeccak256) throw new ExampleError('Missing appData document/hash.')
}
export async function checkDeployment(connection: Connection) {
  guardConfig(await connection.getGenesisHash())
  const [programAccount, state] = await connection.getMultipleAccountsInfo([program, delegate], 'confirmed')
  if (!programAccount?.executable || !state?.owner.equals(program)) throw new ExampleError('Pinned staging program/state is unavailable; do not substitute a deployment.')
  const [sell, buy] = await Promise.all([
    getMint(connection, new PublicKey(config.sellMint), 'confirmed', config.sellTokenProgramId),
    getMint(connection, new PublicKey(config.buyMint), 'confirmed', config.buyTokenProgramId),
  ])
  if (sell.decimals !== config.sellDecimals || buy.decimals !== config.buyDecimals) throw new ExampleError('Mint decimals changed.')
}
export async function inspectWallet(connection: Connection, owner: PublicKey, execute: boolean) {
  const sellAta = getAssociatedTokenAddressSync(new PublicKey(config.sellMint), owner, false, config.sellTokenProgramId)
  const buyAta = getAssociatedTokenAddressSync(new PublicKey(config.buyMint), owner, false, config.buyTokenProgramId)
  const [sellInfo, buyInfo, bufferInfo] = await connection.getMultipleAccountsInfo([sellAta, buyAta, buyBuffer], 'confirmed')
  console.log({ sellAta: sellAta.toBase58(), buyAta: buyAta.toBase58(), buyBuffer: buyBuffer.toBase58(),
    accountsExist: [Boolean(sellInfo), Boolean(buyInfo), Boolean(bufferInfo)] })
  if (!execute) return
  if (!sellInfo) throw new ExampleError(`Missing sell ATA ${sellAta.toBase58()}.`)
  if (!buyInfo) throw new ExampleError(`Missing buy ATA ${buyAta.toBase58()}.`)
  if (!bufferInfo) throw new ExampleError(`Missing buy buffer ${buyBuffer.toBase58()}.`)
  const sell = unpackAccount(sellAta, sellInfo, config.sellTokenProgramId)
  const buy = unpackAccount(buyAta, buyInfo, config.buyTokenProgramId)
  const buffer = unpackAccount(buyBuffer, bufferInfo, config.buyTokenProgramId)
  if (!sell.owner.equals(owner) || !buy.owner.equals(owner) || !sell.mint.equals(new PublicKey(config.sellMint)) ||
      !buy.mint.equals(new PublicKey(config.buyMint)) || !buffer.mint.equals(buy.mint) || !buffer.owner.equals(delegate) ||
      !sell.isInitialized || !buy.isInitialized || !buffer.isInitialized ||
      sell.isFrozen || buy.isFrozen || buffer.isFrozen || sell.amount < config.amount) throw new ExampleError('Token accounts, buffer, balances or authorities do not match this flow.')
  if (sell.delegate && !sell.delegate.equals(delegate)) throw new ExampleError('Sell account has a different delegate; review open orders before changing it explicitly.')
  console.log({ delegate: sell.delegate?.toBase58(), delegatedAmount: sell.delegatedAmount.toString() })
}
export function buildCreation(sdk: SolanaTradingSdk, order: SolanaSwapOrder, owner: PublicKey, recent: { blockhash: string; lastValidBlockHeight: number }) {
  // Exact approval + creation are atomic; approval REPLACES CoW's previous allowance.
  const approval = sdk.approveCowProtocol({
    ownerAddress: owner, sellTokenAddress: config.sellMint, sellTokenProgramId: config.sellTokenProgramId,
    approveAmount: order.intent.sellAmount,
  })
  return new Transaction({ feePayer: owner, ...recent }).add(approval, order.instruction)
}
export function signAndSave(transaction: Transaction, order: SolanaSwapOrder, owner: Keypair, path: string, recent: { blockhash: string; lastValidBlockHeight: number }): SavedOrder {
  if (existsSync(path)) throw new ExampleError('Saved attempt exists; resume without execution flags.')
  if (!owner.publicKey.equals(order.intent.owner) || !transaction.feePayer?.equals(owner.publicKey)) throw new ExampleError('Signing key/fee payer mismatch.')
  transaction.sign(owner)
  if (!transaction.signature || !transaction.verifySignatures()) throw new ExampleError('Transaction signature verification failed.')
  const saved: SavedOrder = {
    environment: config.env, genesisHash: config.genesisHash, apiBase: config.apiBase, program: config.program,
    uid: order.orderId, orderPda: order.orderPda.toBase58(), owner: owner.publicKey.toBase58(),
    sellTokenAccount: order.intent.sellTokenAccount.toBase58(), buyTokenAccount: order.intent.buyTokenAccount.toBase58(),
    sellMint: order.intent.sellMint.toBase58(), buyMint: order.intent.buyMint.toBase58(),
    intentHex: Buffer.from(encodeOrderIntent(order.intent)).toString('hex'), signature: bs58.encode(transaction.signature),
    ...recent, phase: 'submission_unknown',
  }
  validateSaved(saved)
  const fd = openSync(path, 'wx', 0o600)
  try { writeFileSync(fd, JSON.stringify(saved, null, 2) + '\n'); fsyncSync(fd) } finally { closeSync(fd) }
  console.log({ uid: saved.uid, orderPda: saved.orderPda, creationSignature: saved.signature, lastValidBlockHeight: saved.lastValidBlockHeight })
  return saved
}
export async function submitOnce(connection: Pick<Connection, 'sendRawTransaction' | 'confirmTransaction'>, transaction: Transaction, saved: SavedOrder) {
  if (!saved.signature || saved.funding === 'sponsored') throw new ExampleError('Expected a fully signed owner-funded attempt.')
  try {
    const returned = await connection.sendRawTransaction(transaction.serialize(), { skipPreflight: false, preflightCommitment: 'confirmed', maxRetries: 0 })
    if (returned !== saved.signature) throw new ExampleError('RPC returned a different creation signature.')
    const result = await connection.confirmTransaction({ signature: saved.signature, blockhash: saved.blockhash, lastValidBlockHeight: saved.lastValidBlockHeight }, 'confirmed')
    if (result.value.err) throw new ExampleError('Creation transaction failed.')
  } catch {
    console.log('Creation outcome unconfirmed. Reconcile saved identifiers; no replacement transaction was created.')
  }
}
export async function main(args = process.argv.slice(2)) {
  const execute = args.includes('--execute-user-funded')
  requireExecutionConsent(execute, args.includes('--ack-real-assets'))
  const statePath = process.env.STATE_FILE ?? 'solana-state.json'
  if (execute && existsSync(statePath)) throw new ExampleError('State file exists; resume without execution flags. Do not choose a new file to bypass reconciliation.')
  const rpcUrl = process.env.RPC_URL
  if (!rpcUrl) throw new ExampleError('Set RPC_URL for mainnet-beta.')
  const connection = createConnection(rpcUrl)
  await checkDeployment(connection)
  const token = process.env.API_BEARER_TOKEN
  if (existsSync(statePath)) {
    const saved = JSON.parse(readFileSync(statePath, 'utf8')) as SavedOrder
    validateSaved(saved)
    return trackOrder(connection, trackingApi(token), saved)
  }
  if (!process.env.OWNER_ADDRESS) throw new ExampleError('Set OWNER_ADDRESS; quote mode needs no key.')
  const owner = new PublicKey(process.env.OWNER_ADDRESS)
  if (!PublicKey.isOnCurve(owner.toBytes())) throw new ExampleError('This CLI requires a keypair wallet, not a PDA/multisig.')
  let signer: Keypair | undefined
  if (execute) {
    if (!process.env.SOLANA_SECRET_KEY_FILE) throw new ExampleError('Execution requires SOLANA_SECRET_KEY_FILE for a dedicated wallet.')
    const bytes: unknown = JSON.parse(readFileSync(process.env.SOLANA_SECRET_KEY_FILE, 'utf8'))
    if (!Array.isArray(bytes) || bytes.length !== 64 || bytes.some(b => !Number.isInteger(b) || b < 0 || b > 255)) throw new ExampleError('Expected a Solana CLI JSON keypair file with 64 bytes.')
    signer = Keypair.fromSecretKey(Uint8Array.from(bytes))
    if (!signer.publicKey.equals(owner)) throw new ExampleError('Owner does not match keypair.')
  }
  await inspectWallet(connection, owner, execute)
  const api = createApi(token)
  const sdk = new SolanaTradingSdk({ env: config.env, orderBookApi: api })
  const { quote, order } = await quoteAndBuild(sdk, owner)
  console.log({ uid: order.orderId, orderPda: order.orderPda.toBase58(), program: program.toBase58(), delegate: delegate.toBase58(),
    sellAmount: order.intent.sellAmount.toString(),
    expectedBuyAmount: quote.quoteResults.amountsAndCosts.afterPartnerFees.buyAmount.toString(),
    minimumBuyAmount: order.intent.buyAmount.toString(), validTo: order.intent.validTo,
    quoted: quote.quoteResults.quoteResponse, appData: order.appDataInfo, funder: quote.solanaQuote.funder?.toBase58(), selectedFlow: 'user-funded' })
  if (!signer) { console.log('Read-only inspection complete. No upload, signature, approval or submission.'); return }
  if (await connection.getAccountInfo(order.orderPda, 'confirmed')) throw new ExampleError('Order PDA already exists; reconcile it before another creation.')
  await api.uploadAppData(order.appDataInfo!.appDataKeccak256, order.appDataInfo!.fullAppData)
  const recent = await connection.getLatestBlockhash('confirmed')
  const transaction = buildCreation(sdk, order, owner, recent)
  const fee = await connection.getFeeForMessage(transaction.compileMessage(), 'confirmed')
  const rent = await connection.getMinimumBalanceForRentExemption(264, 'confirmed')
  if (fee.value == null || await connection.getBalance(owner, 'confirmed') < fee.value + rent + 10_000) throw new ExampleError('Insufficient SOL for creation fee, order rent and sample reserve.')
  validateOrder(quote, order, owner)
  const saved = signAndSave(transaction, order, signer, statePath, recent)
  await submitOnce(connection, transaction, saved)
  return trackOrder(connection, trackingApi(token), saved)
}
if (require.main === module) main().catch((error: unknown) => {
  console.error(error instanceof ExampleError ? error.message : 'RPC/API/configuration error. Check inputs privately; retain signature/PDA/UID. Never blindly create a replacement.')
  process.exitCode = 1
})
