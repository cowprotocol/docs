import { sha256 } from '@noble/hashes/sha256'
import { Buffer } from 'buffer'
import type { Connection, ParsedTransactionWithMeta } from '@solana/web3.js'
import { PublicKey, SolanaJSONRPCError, SolanaJSONRPCErrorCode, SYSVAR_INSTRUCTIONS_PUBKEY } from '@solana/web3.js'
import { buyBuffer, config, delegate, program, ExampleError } from './config'
import { findOrderPda } from '@cowprotocol/sdk-trading-solana'
import bs58 from 'bs58'

export interface SavedOrder {
  environment: 'staging'
  genesisHash: string
  apiBase: string
  program: string
  uid: string
  orderPda: string
  owner: string
  sellTokenAccount: string
  buyTokenAccount: string
  sellMint: string
  buyMint: string
  intentHex: string
  signature: string | null
  funding?: 'owner-funded' | 'sponsored'
  feePayer?: string
  messageHash?: string
  blockhash: string
  lastValidBlockHeight: number
  phase: 'submission_unknown'
}
export interface Order {
  uid: string; orderPda: string; status: string; executedSellAmount: string; executedBuyAmount: string
}
export interface Trade {
  orderUid: string; owner: string; sellToken: string; buyToken: string
  sellAmount: string; buyAmount: string; txSignature: string; instructionIndex: number; slot?: number | null
}
export class HttpError extends Error {
  constructor(public status: number) { super(`Order-book HTTP ${status}`) }
}
export async function readJson<T>(path: string, token?: string): Promise<T> {
  const response = await fetch(config.apiBase + path, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    signal: AbortSignal.timeout(30_000), redirect: 'error',
  })
  if (!response.ok) throw new HttpError(response.status)
  return await response.json() as T
}
// Early raw-HTTP journals used different field names and stored the mints only inside the intent.
type RawJournal = Omit<SavedOrder, 'phase' | 'environment' | 'signature' | 'sellTokenAccount' | 'buyTokenAccount' | 'sellMint' | 'buyMint'> & {
  phase: 'submission-unknown'; sellAta: string; buyAta: string; creationSignature: string | null
}
export function validateSaved(input: SavedOrder | RawJournal): SavedOrder {
  let saved: SavedOrder
  if (input.phase === 'submission-unknown') {
    if (!/^[a-f0-9]{426}$/i.test(input.intentHex)) throw new ExampleError('Invalid saved intent.')
    const bytes = Buffer.from(input.intentHex, 'hex')
    saved = { ...input, environment: 'staging', phase: 'submission_unknown', signature: input.creationSignature,
      sellTokenAccount: input.sellAta, buyTokenAccount: input.buyAta,
      sellMint: new PublicKey(bytes.subarray(64, 96)).toBase58(), buyMint: new PublicKey(bytes.subarray(128, 160)).toBase58() }
  } else {
    saved = input
  }
  if (saved.phase !== 'submission_unknown' || !Number.isSafeInteger(saved.lastValidBlockHeight) || saved.lastValidBlockHeight < 0) {
    throw new ExampleError('Invalid saved attempt or blockhash window.')
  }
  if (saved.funding === 'sponsored') {
    if (!saved.feePayer || new PublicKey(saved.feePayer).equals(new PublicKey(saved.owner))) throw new ExampleError('Expected a distinct sponsor.')
  } else if (saved.signature === null || (saved.feePayer && saved.feePayer !== saved.owner) ||
             (saved.funding !== undefined && saved.funding !== 'owner-funded')) {
    throw new ExampleError('Expected an owner-funded signature and fee payer.')
  }
  if (saved.environment !== config.env || saved.genesisHash !== config.genesisHash || saved.apiBase !== config.apiBase || saved.program !== config.program) {
    throw new ExampleError('Saved order deployment mismatch.')
  }
  if (!/^0x[\da-f]{64}$/i.test(saved.uid) || !/^[\da-f]{426}$/i.test(saved.intentHex)) throw new ExampleError('Invalid saved intent/UID.')
  const hash = '0x' + Buffer.from(sha256(Buffer.from(saved.intentHex, 'hex'))).toString('hex')
  if (hash !== saved.uid) throw new ExampleError('Saved UID does not match intent.')
  const bytes = Buffer.from(saved.intentHex, 'hex')
  const fields = [saved.owner, saved.sellTokenAccount, saved.sellMint, saved.buyTokenAccount, saved.buyMint]
  fields.forEach((value, index) => {
    if (!new PublicKey(value).toBuffer().equals(bytes.subarray(index * 32, index * 32 + 32))) throw new ExampleError('Saved accounts do not match intent.')
  })
  if (saved.sellMint !== config.sellMint || saved.buyMint !== config.buyMint ||
      findOrderPda(program, Buffer.from(hash.slice(2), 'hex'), config.env)[0].toBase58() !== saved.orderPda ||
      (saved.signature !== null && bs58.decode(saved.signature).length !== 64) || bs58.decode(saved.blockhash).length !== 32) throw new ExampleError('Saved identifiers mismatch.')
  return saved
}

// An RPC confirmation timeout/expiry is not evidence that creation never landed.
export async function creationStatus(connection: Pick<Connection, 'getSignatureStatuses' | 'getBlockHeight' | 'getAccountInfo'>, saved: SavedOrder) {
  if (saved.signature === null) {
    const pda = await connection.getAccountInfo(new PublicKey(saved.orderPda), 'confirmed')
    if (pda) {
      if (!pda.owner.equals(program) || pda.executable || pda.data.length !== 264 || pda.data[0] !== 128 ||
          !pda.data.subarray(51).equals(Buffer.from(saved.intentHex, 'hex'))) throw new ExampleError('Order PDA does not match the saved intent.')
      return 'order-account-present'
    }
  } else {
    const response = await connection.getSignatureStatuses([saved.signature], { searchTransactionHistory: true })
    const status = response.value[0]
    if (status?.err) throw new ExampleError('Creation transaction failed on chain; reconcile the saved attempt.')
    if (status?.confirmationStatus === 'confirmed' || status?.confirmationStatus === 'finalized') return 'confirmed'
  }
  const height = await connection.getBlockHeight('confirmed')
  return height > saved.lastValidBlockHeight ? 'expired-or-unknown' : 'pending'
}

type SettlementInstructions = ParsedTransactionWithMeta['transaction']['message']['instructions']

function readSettlementInstruction(instructions: SettlementInstructions, index: number, discriminator: 0 | 1) {
  const name = discriminator === 0 ? 'BeginSettle' : 'FinalizeSettle'
  const ix = Number.isInteger(index) && index >= 0 ? instructions[index] : undefined
  if (!ix || !ix.programId.equals(program) || !('accounts' in ix)) {
    throw new ExampleError('Expected a top-level ' + name + ' instruction from the saved program.')
  }
  let data: Buffer
  try {
    data = Buffer.from(bs58.decode(ix.data))
  } catch {
    throw new ExampleError('Invalid base58 data in the ' + name + ' instruction.')
  }
  if (data[0] !== discriminator) throw new ExampleError('Expected ' + name + ' instruction data.')
  return { accounts: ix.accounts, data }
}

// v0.5 settlement interface at 237476455. The indexer records the top-level BeginSettle index.
function verifyOrderFill(instructions: SettlementInstructions, saved: SavedOrder, trade: Trade) {
  const beginIndex = trade.instructionIndex
  const begin = readSettlementInstruction(instructions, beginIndex, 0)
  // Discriminator, u16 counterpart index, i64 auction ID, order count, then one pull count per order.
  const countsOffset = 12
  if (begin.data.length < countsOffset) throw new ExampleError('Truncated BeginSettle instruction header.')
  const orderCount = begin.data[11]
  const counts = begin.data.subarray(countsOffset, countsOffset + orderCount)
  const pullCount = counts.reduce((sum, count) => sum + count, 0)
  if (orderCount === 0 || counts.length !== orderCount || begin.data.length !== countsOffset + orderCount + 8 * pullCount ||
      begin.accounts.length !== 5 + 3 * orderCount + pullCount) {
    throw new ExampleError('BeginSettle instruction pull data or accounts do not match its order counts.')
  }

  const finalizeIndex = begin.data.readUInt16LE(1)
  if (finalizeIndex <= beginIndex) throw new ExampleError('FinalizeSettle must follow its BeginSettle instruction.')
  const finalize = readSettlementInstruction(instructions, finalizeIndex, 1)
  // One push per order, carried as all source buffer bumps followed by all little-endian u64 amounts.
  if (finalize.data.length !== 3 + 9 * orderCount || finalize.accounts.length !== 4 + 3 * orderCount) {
    throw new ExampleError('FinalizeSettle instruction push data or accounts do not match the order count.')
  }
  if (finalize.data.readUInt16LE(1) !== beginIndex) throw new ExampleError('FinalizeSettle points to a different BeginSettle instruction.')
  if (!begin.accounts[1].equals(SYSVAR_INSTRUCTIONS_PUBKEY) || !finalize.accounts[0].equals(SYSVAR_INSTRUCTIONS_PUBKEY) ||
      !begin.accounts[2].equals(delegate) || !finalize.accounts[1].equals(delegate)) {
    throw new ExampleError('Settlement instruction sysvar or state PDA mismatch.')
  }

  let accountOffset = 5
  let amountOffset = countsOffset + orderCount
  let matched = false
  for (const [ordinal, count] of counts.entries()) {
    const [orderPda, sellAccount, sellMint] = begin.accounts.slice(accountOffset, accountOffset + 3)
    const firstPull = amountOffset
    accountOffset += 3 + count // skip this order's transfer destinations
    amountOffset += 8 * count
    if (orderPda.toBase58() !== saved.orderPda) continue
    if (matched) throw new ExampleError('Duplicate saved order PDA in BeginSettle order groups.')
    matched = true

    // The instructions sysvar is the mint placeholder for a plain SPL Transfer.
    if (sellAccount.toBase58() !== saved.sellTokenAccount ||
        !(sellMint.equals(SYSVAR_INSTRUCTIONS_PUBKEY) || sellMint.toBase58() === saved.sellMint)) {
      throw new ExampleError('BeginSettle order group does not match the saved sell account and mint.')
    }
    const [buffer, buyAccount, buyMint] = finalize.accounts.slice(4 + 3 * ordinal, 7 + 3 * ordinal)
    if (!buffer.equals(buyBuffer) || buyAccount.toBase58() !== saved.buyTokenAccount ||
        !(buyMint.equals(SYSVAR_INSTRUCTIONS_PUBKEY) || buyMint.toBase58() === saved.buyMint)) {
      throw new ExampleError('FinalizeSettle push does not match the saved buy account, mint and buffer.')
    }

    let pulled = 0n
    for (let offset = firstPull; offset < amountOffset; offset += 8) pulled += begin.data.readBigUInt64LE(offset)
    const pushed = finalize.data.readBigUInt64LE(3 + orderCount + 8 * ordinal)
    if (pulled > 0xffff_ffff_ffff_ffffn || pulled !== BigInt(trade.sellAmount) || pushed !== BigInt(trade.buyAmount)) {
      throw new ExampleError('Settlement pull or push amounts do not match the indexed fill.')
    }
  }
  if (!matched) throw new ExampleError('BeginSettle order groups do not contain the saved order PDA.')
}

function unsupportedSettlement(signature: string) {
  return new ExampleError(`Settlement verification pending for ${signature}: unsupported transaction version. Keep the journal. Read the finalized receipt with a version-aware client and verify the instruction pair and token balances.`)
}

async function readSettlement(connection: Pick<Connection, 'getParsedTransaction'>, signature: string) {
  try {
    return await connection.getParsedTransaction(signature, { commitment: 'finalized', maxSupportedTransactionVersion: 0 })
  } catch (error) {
    if (error instanceof SolanaJSONRPCError && error.code === SolanaJSONRPCErrorCode.JSON_RPC_SERVER_ERROR_UNSUPPORTED_TRANSACTION_VERSION) {
      throw unsupportedSettlement(signature)
    }
    // A provider can return a receipt outside the requested range. The pinned
    // web3.js result parser then rejects its top-level version field.
    if (error instanceof Error && error.name === 'StructError' && 'path' in error &&
        Array.isArray(error.path) && error.path.length === 1 && error.path[0] === 'version') {
      throw unsupportedSettlement(signature)
    }
    throw error
  }
}

// Restrict verification to this example's classic SPL token accounts and finalized RPC receipts.
export function verifySettlementTransaction(tx: ParsedTransactionWithMeta | null, saved: SavedOrder, trades: Trade[]) {
  if (!tx || !tx.meta || tx.meta.err !== null) throw new ExampleError('Settlement transaction is missing or failed.')
  if (tx.version !== undefined && tx.version !== 'legacy' && tx.version !== 0) {
    throw unsupportedSettlement(trades[0]?.txSignature ?? tx.transaction.signatures[0])
  }
  const keys = tx.transaction.message.accountKeys.map(k => k.pubkey.toBase58())
  for (const trade of trades) {
    if (tx.transaction.signatures[0] !== trade.txSignature) throw new ExampleError('Settlement transaction signature mismatch.')
    if (trade.slot != null && trade.slot !== tx.slot) throw new ExampleError('Settlement slot mismatch.')
    verifyOrderFill(tx.transaction.message.instructions, saved, trade)
  }
  function balance(which: 'preTokenBalances' | 'postTokenBalances', account: string, mint: string) {
    const entry = tx!.meta![which]?.find(b => keys[b.accountIndex] === account && b.mint === mint)
    if (!entry) throw new ExampleError('Missing token balance evidence; verification remains pending.')
    return BigInt(entry.uiTokenAmount.amount)
  }
  const spent = balance('preTokenBalances', saved.sellTokenAccount, saved.sellMint) - balance('postTokenBalances', saved.sellTokenAccount, saved.sellMint)
  const received = balance('postTokenBalances', saved.buyTokenAccount, saved.buyMint) - balance('preTokenBalances', saved.buyTokenAccount, saved.buyMint)
  const sell = trades.reduce((n,t) => n + BigInt(t.sellAmount), 0n)
  const buy = trades.reduce((n,t) => n + BigInt(t.buyAmount), 0n)
  if (spent !== sell || received !== buy) throw new ExampleError('Token balance deltas do not match these fills; inspect the transaction manually.')
}
export interface TrackingApi {
  getOrder(uid: string): Promise<Order>
  getTrades(uid: string): Promise<Trade[]>
}
export function trackingApi(token?: string): TrackingApi {
  return {
    getOrder: uid => readJson<Order>('/api/v1/orders/' + uid, token),
    async getTrades(uid) {
      const all: Trade[] = []
      for (let offset = 0; offset < 10_000; offset += 100) {
        const page = await readJson<Trade[]>(`/api/v2/trades?orderUid=${uid}&offset=${offset}&limit=100`, token)
        all.push(...page)
        if (page.length < 100) return all
      }
      throw new ExampleError('Trade pagination budget exhausted; resume and reconcile.')
    },
  }
}
export async function trackOrder(
  connection: Pick<Connection, 'getSignatureStatuses' | 'getBlockHeight' | 'getAccountInfo' | 'getParsedTransaction'>,
  api: TrackingApi, input: SavedOrder | RawJournal,
  options: { attempts?: number; pause?: (ms: number) => Promise<void>; log?: (value: unknown) => void } = {},
) {
  const saved = validateSaved(input)
  const pause = options.pause ?? (ms => new Promise(resolve => setTimeout(resolve, ms)))
  const log = options.log ?? console.log
  for (let attempt = 0; attempt < (options.attempts ?? 120); attempt++) {
    try {
      log({ creation: await creationStatus(connection, saved), uid: saved.uid })
      const order = await api.getOrder(saved.uid)
      if (order.uid !== saved.uid || order.orderPda !== saved.orderPda) throw new ExampleError('Indexed order identifiers mismatch.')
      log({ status: order.status, executedSell: order.executedSellAmount, executedBuy: order.executedBuyAmount })
      if (['fulfilled', 'cancelled', 'expired'].includes(order.status)) {
        const trades = await api.getTrades(saved.uid)
        if (trades.some(t => t.orderUid !== saved.uid || t.owner !== saved.owner || t.sellToken !== saved.sellMint || t.buyToken !== saved.buyMint)) {
          throw new ExampleError('Indexed fill does not match saved order.')
        }
        const sell = trades.reduce((n,t) => n + BigInt(t.sellAmount), 0n)
        const buy = trades.reduce((n,t) => n + BigInt(t.buyAmount), 0n)
        if (sell === BigInt(order.executedSellAmount) && buy === BigInt(order.executedBuyAmount) && (order.status !== 'fulfilled' || buy > 0n)) {
          const intent = Buffer.from(saved.intentHex, 'hex')
          if (order.status === 'fulfilled' && (sell !== intent.readBigUInt64LE(160) || buy < intent.readBigUInt64LE(168))) {
            throw new ExampleError('Fulfilled executions do not satisfy the signed sell target and buy minimum.')
          }
          const groups = new Map<string, Trade[]>()
          const seen = new Set<string>()
          for (const trade of trades) {
            const key = `${trade.txSignature}:${trade.instructionIndex}`
            if (seen.has(key)) throw new ExampleError('Duplicate fill record.')
            seen.add(key)
            groups.set(trade.txSignature, [...groups.get(trade.txSignature) ?? [], trade])
          }
          let pendingFinalizedVisibility = false
          for (const [signature, fills] of groups) {
            const tx = await readSettlement(connection, signature)
            if (tx === null) {
              // API indexing can precede finalized RPC visibility. Keep polling the same
              // identifiers, but still inspect other transactions for definitive errors.
              pendingFinalizedVisibility = true
              log({ verification: 'pending-finalized-visibility', signature, uid: saved.uid })
              continue
            }
            verifySettlementTransaction(tx, saved, fills)
          }
          if (!pendingFinalizedVisibility) {
            log({ terminal: order.status, verifiedSettlements: groups.size })
            return order
          }
        }
      }
    } catch (error) {
      // API indexing/transport failures can be retried. RPC/config/verification errors stop
      // with saved state intact; resume later rather than signing another creation.
      if (!(error instanceof HttpError && (error.status === 404 || error.status === 429 || error.status >= 500)) &&
          !(error instanceof TypeError) && !(error instanceof DOMException)) throw error
    }
    if (attempt + 1 < (options.attempts ?? 120)) await pause(Math.min(5000 * 2 ** Math.min(attempt, 3), 30000))
  }
  throw new ExampleError('Tracking paused; retain state and resume. This does not cancel the order or prove creation failed.')
}
