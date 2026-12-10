const { test, before, after } = require('node:test')
const assert = require('node:assert/strict')
const ganache = require('ganache')
const { ethers } = require('ethers')
const { packOrderUidParams } = require('@cowprotocol/contracts')

const fixtureOwner = '0x' + '11'.repeat(20)
const fixtureUid = owner => packOrderUidParams({
  orderDigest: ethers.utils.id('Safe fixture'), owner, validTo: 1900003600,
})
const calldata = uid => cow.interface.encodeFunctionData('setPreSignature', [uid, true])

let engine,rpc,safe,cow,owners,submitter
before(async()=>{
  engine=ganache.provider({logging:{quiet:true},chain:{chainId:11155111},wallet:{deterministic:true,totalAccounts:3}})
  rpc=new ethers.providers.Web3Provider(engine)
  // Fixture keys exist only inside this in-memory chain. Never read or use a real wallet.
  owners=Object.values(engine.getInitialAccounts()).slice(0,2).map(a=>new ethers.Wallet(a.secretKey,rpc))
  submitter=rpc.getSigner(2)
  const deploy=async(artifact,args=[])=>{const c=await new ethers.ContractFactory(artifact.abi,artifact.bytecode,owners[0]).deploy(...args);return c.deployed()}
  const safeArtifact=require('@safe-global/safe-contracts/build/artifacts/contracts/Safe.sol/Safe.json')
  const singleton=await deploy(safeArtifact)
  const proxy=await deploy(require('@safe-global/safe-contracts/build/artifacts/contracts/proxies/SafeProxy.sol/SafeProxy.json'),[singleton.address])
  safe=new ethers.Contract(proxy.address,safeArtifact.abi,submitter)
  await (await safe.setup(owners.map(x=>x.address),2,ethers.constants.AddressZero,'0x',ethers.constants.AddressZero,ethers.constants.AddressZero,0,ethers.constants.AddressZero)).wait()
  cow=await deploy(require('@cowprotocol/contracts/lib/contracts/GPv2Settlement.json'),[ethers.constants.AddressZero,ethers.constants.AddressZero])
})
after(async()=>{await engine?.disconnect()})
const txTypes={SafeTx:[['to','address'],['value','uint256'],['data','bytes'],['operation','uint8'],['safeTxGas','uint256'],['baseGas','uint256'],['gasPrice','uint256'],['gasToken','address'],['refundReceiver','address'],['nonce','uint256']].map(([name,type])=>({name,type}))}
async function execute(data,signerCount=2) {
  const tx={to:cow.address,value:0,data,operation:0,safeTxGas:250000,baseGas:0,gasPrice:0,gasToken:ethers.constants.AddressZero,refundReceiver:ethers.constants.AddressZero,nonce:(await safe.nonce()).toString()}
  const signatures=await Promise.all(owners.slice(0,signerCount).map(async w=>({address:w.address,signature:await w._signTypedData({chainId:11155111,verifyingContract:safe.address},txTypes,tx)})))
  signatures.sort((a,b)=>a.address.toLowerCase().localeCompare(b.address.toLowerCase()))
  const packed=ethers.utils.hexConcat(signatures.map(x=>x.signature))
  return safe.execTransaction(tx.to,tx.value,tx.data,tx.operation,tx.safeTxGas,tx.baseGas,tx.gasPrice,tx.gasToken,tx.refundReceiver,packed)
}
test('actual Safe 1.4.1 threshold and CoW owner authentication: controller cannot pre-sign Safe order',async()=>{
  const plan={ uid: fixtureUid(safe.address) }
  await assert.rejects(cow.connect(owners[0]).setPreSignature(plan.uid,true),/cannot presign|revert/)
  await assert.rejects(execute(calldata(plan.uid),1),/GS020|revert/)
  assert((await cow.preSignature(plan.uid)).isZero())
  const receipt=await(await execute(calldata(plan.uid))).wait()
  assert(receipt.logs.some(l=>l.topics[0]===safe.interface.getEventTopic('ExecutionSuccess')))
  assert((await cow.preSignature(plan.uid)).eq(ethers.utils.id('GPv2Signing.Scheme.PreSign')))
  assert.notEqual((await submitter.getAddress()).toLowerCase(),safe.address.toLowerCase())
  // The fixture sends identical handoff calldata to a locally deployed CoW contract,
  // not the configured staging address. This tests Safe/CoW authentication, not a fill.
})
test('successful outer receipt can contain failed Safe execution; no authorization appears',async()=>{
  const other={ uid: fixtureUid(fixtureOwner) }
  const receipt=await(await execute(calldata(other.uid))).wait()
  assert.equal(receipt.status,1)
  assert(receipt.logs.some(l=>l.topics[0]===safe.interface.getEventTopic('ExecutionFailure')))
  assert((await cow.preSignature(other.uid)).isZero())
})
test('Safe can revoke/invalidate its UID; controller cannot, and re-presign does not reset fills',async()=>{
  const plan={ uid: fixtureUid(safe.address) }
  await (await execute(cow.interface.encodeFunctionData('setPreSignature',[plan.uid,false]))).wait()
  assert((await cow.preSignature(plan.uid)).isZero())
  await assert.rejects(cow.connect(owners[0]).invalidateOrder(plan.uid),/does not own|revert/)
  await (await execute(cow.interface.encodeFunctionData('invalidateOrder',[plan.uid]))).wait()
  await (await execute(calldata(plan.uid))).wait()
  assert((await cow.filledAmount(plan.uid)).eq(ethers.constants.MaxUint256))
})
