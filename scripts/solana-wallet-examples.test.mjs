import assert from 'node:assert/strict'
import {readFile, writeFile} from 'node:fs/promises'
import path from 'node:path'
import test from 'node:test'
import {Connection, Keypair, PublicKey} from '@solana/web3.js'
import {AccountLayout, MintLayout, TOKEN_PROGRAM_ID, getAssociatedTokenAddressSync} from '@solana/spl-token'
import {PROGRAM_ID, accounts as squadsAccounts} from '@sqds/multisig'
import deployment from './dist/config.js'

const { config, program, delegate, buyBuffer } = deployment
const { genesisHash } = config
const sellMint = new PublicKey(config.sellMint), buyMint = new PublicKey(config.buyMint)

const key = n => Keypair.fromSeed(Buffer.alloc(32, n))
const owner = key(7)
const rpcUrl = 'https://rpc.invalid'
const baseDir = process.cwd()

// Run the displayed statements with a fixture wallet and mocked network boundaries.
// Hoist ES module imports so the snippets can share the same application scope.
async function loadExample(file, name, markers) {
  const mdx = await readFile(path.join(baseDir,file), 'utf8')
  const blocks = [...mdx.matchAll(/^```(?:js|typescript)\n([\s\S]*?)^```$/gm)].map(match => match[1])
  const imports = []
  const source = markers.map(marker => {
    const matches = blocks.filter(block => block.includes(marker))
    assert.equal(matches.length, 1, marker)
    const importStatement = /^import (?:\{[^}]*\}|[^\n]+?) from ['"][^'"\n]+['"];?$/gm
    return matches[0].replace(importStatement, statement => {
      imports.push(statement)
      return ''
    })
  }).join('\n')
  await writeFile(path.join(baseDir,name + '.mjs'), [...imports, 'export async function run({ wallet, ownerAddress, rpcUrl }) {', source, '}'].join('\n'))
  return (await import('./' + name + '.mjs')).run
}
const inspectAccounts = await loadExample('approvals.mdx', 'inspect-wallet-accounts', ['function inspectToken('])
const inspectSquads = await loadExample('trade-from-a-squads-vault.mdx', 'inspect-multisig', ['accounts.Multisig.fromAccountInfo'])

function splAccount(mint, authority, state = 1) {
  const data = Buffer.alloc(AccountLayout.span)
  AccountLayout.encode({mint, owner:authority, amount:1_000_000n, delegateOption:0, delegate:PublicKey.default,
    state, isNativeOption:0, isNative:0n, delegatedAmount:0n, closeAuthorityOption:0, closeAuthority:PublicKey.default}, data)
  return {owner:TOKEN_PROGRAM_ID, data}
}
function splMint(decimals) {
  const data = Buffer.alloc(MintLayout.span)
  MintLayout.encode({mintAuthorityOption:0,mintAuthority:PublicKey.default,supply:100_000_000n,
    decimals,isInitialized:true,freezeAuthorityOption:0,freezeAuthority:PublicKey.default}, data)
  return {owner:TOKEN_PROGRAM_ID, data}
}

test('before quoting, inspect the receiver ATA including missing, wrong program, mint, authority and frozen state', async t => {
  const oldEnv = {...process.env}
  t.after(() => {process.env = oldEnv})
  process.env.RPC_URL = rpcUrl
  process.env.OWNER_ADDRESS = owner.publicKey.toBase58()
  delete process.env.SELL_TOKEN_ACCOUNT
  delete process.env.RECEIVER_ADDRESS
  const vault = PublicKey.findProgramAddressSync([Buffer.from('fixture')], PROGRAM_ID)[0]
  let receiver = owner.publicKey, receiverInfo = splAccount(buyMint, receiver), report
  t.mock.method(console, 'log', value => {report = value})
  t.mock.method(Connection.prototype, 'getGenesisHash', async () => genesisHash)
  t.mock.method(Connection.prototype, 'getMultipleAccountsInfoAndContext', async keys => {
    assert.deepEqual(keys, [program,delegate,sellMint,buyMint,getAssociatedTokenAddressSync(sellMint,owner.publicKey,true),
      getAssociatedTokenAddressSync(buyMint,receiver,true),buyBuffer])
    return {context:{slot:100},value:[{executable:true},{owner:program},splMint(9),splMint(6),
      splAccount(sellMint,owner.publicKey),receiverInfo,splAccount(buyMint,delegate)]}
  })
  await inspectAccounts({})
  assert.ok(report.accounts.every(row => row.ready))
  receiver = vault
  process.env.RECEIVER_ADDRESS = vault.toBase58()
  receiverInfo = splAccount(buyMint, vault)
  await inspectAccounts({})
  assert.equal(report.accounts[0].authority, vault.toBase58())
  for (const invalid of [null, {...receiverInfo,owner:PublicKey.default}, splAccount(sellMint,vault),
    splAccount(buyMint,owner.publicKey), splAccount(buyMint,vault,2), {...receiverInfo,data:Buffer.alloc(5)}]) {
    receiverInfo = invalid
    await assert.rejects(inspectAccounts({}), /Resolve account mismatches/)
    assert.equal(report.accounts[0].ready,false)
    assert.equal(report.accounts[0].exists, Boolean(invalid))
    assert.equal(report.accounts[0].address,getAssociatedTokenAddressSync(buyMint,vault,true).toBase58())
  }
})

test('Squads read-only account decoder checks deployment, account type, threshold, time lock and each member role', async t => {
  const members = [key(2).publicKey,key(3).publicKey,key(4).publicKey]
  const oldEnv = {...process.env}, argv = process.argv
  t.after(() => {process.env = oldEnv; process.argv = argv})
  process.env.RPC_URL = rpcUrl
  process.argv = ['node','inspect-multisig.mjs',key(1).publicKey.toBase58(),...members.map(String)]
  const [data] = squadsAccounts.Multisig.fromArgs({createKey:key(5).publicKey, configAuthority:PublicKey.default,
    threshold:2,timeLock:3600,transactionIndex:3,staleTransactionIndex:0,rentCollector:null,bump:254,
    members:[{key:members[0],permissions:{mask:3}},{key:members[1],permissions:{mask:6}}]}).serialize()
  let value = {owner:PROGRAM_ID,executable:false,data}, report
  t.mock.method(console,'log', result => {report=result})
  t.mock.method(Connection.prototype,'getGenesisHash',async () => genesisHash)
  t.mock.method(Connection.prototype,'getAccountInfoAndContext',async address => {
    assert.ok(address.equals(key(1).publicKey))
    return {context:{slot:100},value}
  })
  await inspectSquads({})
  assert.equal(report.threshold,2)
  assert.equal(report.timeLockSeconds,3600)
  assert.deepEqual(report.roles.map(({member,initiate,vote,execute}) => [member,initiate,vote,execute]), [
    [true,true,true,false],[true,false,true,true],[false,false,false,false]])
  for (const invalid of [{...value,owner:PublicKey.default},{...value,data:Buffer.alloc(data.length)},null]) {
    value = invalid
    await assert.rejects(inspectSquads({}), /Expected a Squads v4 multisig/)
  }
})
