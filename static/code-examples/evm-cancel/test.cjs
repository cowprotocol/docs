const { test } = require('node:test')
const assert = require('node:assert/strict')
const { ethers } = require('ethers')
const cow = require('@cowprotocol/contracts')
const { order, domain, owner, batchDigest, legacyDigest } = require('./vectors.json')

test('the independent contract library reproduces the shared order and cancellation vectors', () => {
  assert.equal(cow.computeOrderUid(domain, order, owner), order.uid)
  assert.equal(cow.hashOrderCancellations(domain, [order.uid]), batchDigest)
  assert.equal(ethers.utils.id('OrderCancellations(bytes[] orderUids)'),
    '0x4c89efb91ae246f78d2fe68b47db2fa1444a121a4f2dc3fda7a5a408c2e3588e')
  const type = { OrderCancellation: [{ name: 'orderUid', type: 'bytes' }] }
  assert.equal(ethers.utils._TypedDataEncoder.hash(domain, type, { orderUid: order.uid }), legacyDigest)
  assert.notEqual(legacyDigest, batchDigest)
})

test('actual settlement artifact rejects wrong owner; owner invalidates exact UID, never a remaining-quantity value',async()=>{
 const ganache=require('ganache');const engine=ganache.provider({logging:{quiet:true},chain:{chainId:domain.chainId},wallet:{deterministic:true,totalAccounts:2}})
 try {
  const rpc=new ethers.providers.Web3Provider(engine),owner=rpc.getSigner(0),other=rpc.getSigner(1)
  const artifact=require('@cowprotocol/contracts/lib/contracts/GPv2Settlement.json')
  const settlement=await new ethers.ContractFactory(artifact.abi,artifact.bytecode,owner).deploy(ethers.constants.AddressZero,ethers.constants.AddressZero);await settlement.deployed()
  const o=order;const uid=cow.computeOrderUid(cow.domain(domain.chainId,settlement.address),o,await owner.getAddress())
  assert.equal((await settlement.filledAmount(uid)).toString(),'0')
  await assert.rejects(settlement.connect(other).invalidateOrder(uid))
  const tx=await settlement.invalidateOrder(uid),receipt=await tx.wait()
  assert.equal(receipt.status,1);assert.equal(receipt.events.find(e=>e.event==='OrderInvalidated').args.owner,await owner.getAddress())
  assert.equal((await settlement.filledAmount(uid)).toString(),ethers.constants.MaxUint256.toString())
  assert.equal((await settlement.filledAmount(o.uid)).toString(),'0')
 } finally {await engine.disconnect()}
})
