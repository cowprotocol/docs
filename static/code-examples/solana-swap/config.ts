import { Buffer } from 'buffer'
import { PublicKey } from '@solana/web3.js'
import { TOKEN_PROGRAM_ID } from '@solana/spl-token'
import { SOLANA_SETTLEMENT_PROGRAM_ID_STAGING, SOLANA_SETTLEMENT_PROGRAM_VERSION_STAGING } from '@cowprotocol/sdk-config'
import { getSettlementSeed, getSolanaSettlementProgramId, getSolanaDelegateAuthority } from '@cowprotocol/sdk-trading-solana'

export class ExampleError extends Error {}

// Staging is mainnet-beta: these are REAL tokens and SOL, not faucet assets.
export const config = {
  env: 'staging' as const,
  apiBase: 'https://barn.api.cow.fi/solana',
  genesisHash: '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d',
  program: 'EzHqcdJssenE2R8xogJ8wpL66PRQet9M6ubpsX4QxpPb',
  version: '0.5',
  sellMint: 'So11111111111111111111111111111111111111112', // existing wrapped SOL
  buyMint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', // USDC
  sellDecimals: 9,
  buyDecimals: 6,
  sellTokenProgramId: TOKEN_PROGRAM_ID,
  buyTokenProgramId: TOKEN_PROGRAM_ID,
  amount: 1_000_000n, // 0.001 existing WSOL; no wrapping or native SOL path here
  slippageBps: 50,
  validForSeconds: 1200,
  appCode: 'cow-docs-solana',
}

export function guardConfig(genesisHash: string) {
  if (genesisHash !== config.genesisHash) throw new ExampleError('RPC must be Solana mainnet-beta; staging uses real assets.')
  if (SOLANA_SETTLEMENT_PROGRAM_ID_STAGING !== config.program || SOLANA_SETTLEMENT_PROGRAM_VERSION_STAGING !== config.version ||
      getSolanaSettlementProgramId(config.env).toBase58() !== config.program) throw new ExampleError('Pinned deployment changed; review configuration.')
}

export const program = getSolanaSettlementProgramId(config.env)
export const delegate = getSolanaDelegateAuthority(config.env)
export const buyBuffer = PublicKey.findProgramAddressSync([
  getSettlementSeed(config.env), new PublicKey(config.buyMint).toBuffer(), Buffer.from('buffer'),
], program)[0]
