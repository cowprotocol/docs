const assert = require('node:assert/strict')
const {
  AbiCoder, Contract, Interface, ZeroAddress, id, keccak256, toUtf8Bytes,
} = require('ethers')
const { setGlobalAdapter } = require('@cowprotocol/sdk-common')
const { EthersV6Adapter } = require('@cowprotocol/sdk-ethers-v6-adapter')
const { computeOrderUid } = require('@cowprotocol/sdk-contracts-ts')
const { OrderBookApi } = require('@cowprotocol/sdk-order-book')

const paramsType = '(address handler,bytes32 salt,bytes staticInput)'
const orderType =
  '(address sellToken,address buyToken,address receiver,' +
  'uint256 sellAmount,uint256 buyAmount,uint32 validTo,bytes32 appData,' +
  'uint256 feeAmount,bytes32 kind,bool partiallyFillable,' +
  'bytes32 sellTokenBalance,bytes32 buyTokenBalance)'
const abi = new Interface([
  `event ConditionalOrderCreated(address indexed owner, ${paramsType} params)`,
  'function singleOrders(address owner,bytes32 paramsHash) view returns (bool)',
  `function getTradeableOrderWithSignature(address owner,${paramsType} params,` +
    `bytes offchainInput,bytes32[] proof) view returns (${orderType} order,bytes signature)`,
  'error PollTryAtEpoch(uint256 timestamp,string reason)',
])
const coder = AbiCoder.defaultAbiCoder()

async function readCandidate(
  contract, created, domain, blockTag, offchainInput, fullAppData
) {
  const { owner, params } = created
  const paramsHash = keccak256(coder.encode([paramsType], [params]))
  if (!await contract.singleOrders(owner, paramsHash, { blockTag })) {
    throw new Error('No current authorization for this owner and params')
  }
  const [order, signature] = await contract.getTradeableOrderWithSignature(
    owner, [...params], offchainInput, [], { blockTag },
  )

  // This fixture maps a sell with ERC-20 balances. Map other modes explicitly.
  assert.equal(order.kind, id('sell'))
  assert.equal(order.sellTokenBalance, id('erc20'))
  assert.equal(order.buyTokenBalance, id('erc20'))
  const terms = {
    sellToken: order.sellToken, buyToken: order.buyToken, receiver: order.receiver,
    sellAmount: order.sellAmount.toString(), buyAmount: order.buyAmount.toString(),
    validTo: Number(order.validTo), feeAmount: order.feeAmount.toString(),
    kind: 'sell', partiallyFillable: order.partiallyFillable,
    sellTokenBalance: 'erc20', buyTokenBalance: 'erc20', appData: order.appData,
  }
  assert.equal(keccak256(toUtf8Bytes(fullAppData)), terms.appData)
  // The UID helper encodes an omitted receiver as the on-chain zero address.
  const uid = computeOrderUid(domain, {
    ...terms,
    receiver: terms.receiver === ZeroAddress ? undefined : terms.receiver,
  }, owner)
  return {
    uid, paramsHash,
    body: {
      ...terms, from: owner, signingScheme: 'eip1271', signature,
      appData: fullAppData, appDataHash: terms.appData,
    },
  }
}

async function runFixture() {
  setGlobalAdapter(new EthersV6Adapter({ provider: {} }))
  const address = (n) => '0x' + n.toString(16).padStart(40, '0')
  const owner = address(1), handler = address(2), composableCoW = address(3)
  const sellToken = address(4), buyToken = address(5), receiver = ZeroAddress
  const fullAppData = '{"version":"1.16.0","metadata":{"orderClass":{"orderClass":"limit"}}}'
  const appDataHash = keccak256(toUtf8Bytes(fullAppData))
  const sellAmount = 1000000n, buyAmount = 2000000n
  const start = 1900000000, validTo = start + 600
  // The relay supplies buyAmount through offchainInput.
  // An empty priceCheckerPayload sets no price floor.
  // For real orders, enforce the owner's limit in the handler or swap guard.
  const staticInput = coder.encode(
    ['(address,address,address,uint256,uint256,uint256,uint256,bool,bytes,bytes32)'],
    [[
      sellToken, buyToken, receiver, sellAmount, sellAmount,
      start, validTo, false, '0x', appDataHash
    ]],
  )
  const params = [handler, id('conditional-relay-fixture'), staticInput]
  const offchainInput = coder.encode(['uint256'], [buyAmount])
  const creation = abi.encodeEventLog(
    abi.getEvent('ConditionalOrderCreated'), [owner, params]
  )
  const created = abi.parseLog(creation).args
  const paramsHash = keccak256(coder.encode([paramsType], [params]))
  const signature = '0x1234' // Opaque placeholder from the mock. No signing takes place.
  const domain = {
    chainId: 1, name: 'Gnosis Protocol', version: 'v2', verifyingContract: address(6)
  }
  const earlyBlock = 123455, eligibleBlock = 123456, removedBlock = 123457
  const contract = new Contract(composableCoW, abi, {
    async call(tx) {
      assert.equal(tx.to, composableCoW)
      assert([earlyBlock, eligibleBlock, removedBlock].includes(tx.blockTag))
      const call = abi.parseTransaction(tx)
      if (call.name === 'singleOrders') {
        assert.deepEqual([...call.args], [owner, paramsHash])
        return abi.encodeFunctionResult(call.name, [tx.blockTag !== removedBlock])
      }

      assert.equal(call.name, 'getTradeableOrderWithSignature')
      assert.equal(call.args.owner, owner)
      assert.deepEqual([...call.args.params], params)
      assert.equal(call.args.offchainInput, offchainInput)
      assert.deepEqual([...call.args.proof], [])
      if (tx.blockTag === earlyBlock) {
        throw abi.makeError(abi.encodeErrorResult('PollTryAtEpoch', [start, 'too early']), tx)
      }
      assert.equal(tx.blockTag, eligibleBlock)
      return abi.encodeFunctionResult(call.name, [[
        sellToken, buyToken, receiver, sellAmount, buyAmount, validTo, appDataHash,
        0, id('sell'), false, id('erc20'), id('erc20'),
      ], signature])
    },
  })
  const read = (blockTag, doc = fullAppData) =>
    readCandidate(contract, created, domain, blockTag, offchainInput, doc)
  await assert.rejects(read(earlyBlock), (error) => {
    const nextPoll = abi.parseError(error.data)
    return nextPoll.name === 'PollTryAtEpoch' && nextPoll.args.timestamp === BigInt(start)
  })
  const candidate = await read(eligibleBlock)
  assert.equal(candidate.paramsHash, paramsHash)
  assert.equal(candidate.body.receiver, ZeroAddress)
  assert.equal(candidate.body.signature, signature)
  assert.equal(candidate.body.appDataHash, appDataHash)
  await assert.rejects(read(eligibleBlock, fullAppData + ' '))

  // Intercept every HTTP request from the real Order Book SDK in-process.
  const orderBook = new OrderBookApi({
    chainId: 1, env: 'prod', baseUrls: { 1: 'https://relay-fixture.invalid' },
    backoffOpts: { numOfAttempts: 1 },
  })
  let postAttempts = 0
  globalThis.fetch = async (input, init) => {
    const url = new URL(input)
    assert.equal(url.origin, 'https://relay-fixture.invalid')
    if (init.method === 'POST') {
      assert.equal(url.pathname, '/api/v1/orders')
      assert.deepEqual(JSON.parse(init.body), candidate.body)
      postAttempts++
      throw new Error('Fixture loses the response after accepting the order')
    }
    if (url.pathname === `/api/v1/orders/${candidate.uid}`) {
      return Response.json({
        ...candidate.body, uid: candidate.uid, owner, status: 'open',
        executedSellAmount: '0', executedBuyAmount: '0',
      })
    }
    assert.equal(url.pathname, '/api/v2/trades')
    assert.equal(url.searchParams.get('orderUid'), candidate.uid)
    return Response.json([])
  }

  // This object stands in for the record written before the first attempt.
  const saved = JSON.parse(JSON.stringify(candidate))
  await assert.rejects(orderBook.sendOrder(saved.body), /Fixture loses the response/)
  const indexed = await orderBook.getOrder(saved.uid)
  assert.equal(indexed.uid, saved.uid)
  assert.equal(indexed.owner, owner)
  assert.equal(indexed.status, 'open')
  assert.deepEqual(await orderBook.getTrades({ orderUid: saved.uid }), [])
  assert.equal(postAttempts, 1)
  await assert.rejects(read(removedBlock), /No current authorization/)
  console.log({ paramsHash, uid: saved.uid, status: indexed.status, trades: 0, postAttempts })
}

module.exports = { abi, readCandidate }
if (require.main === module) {
  runFixture().catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
}
