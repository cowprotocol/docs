const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { Interface, getAddress, keccak256, toBeHex, toUtf8Bytes } = require('ethers')
const { setGlobalAdapter } = require('@cowprotocol/sdk-common')
const { COW_PROTOCOL_SETTLEMENT_CONTRACT_ADDRESS_STAGING, SupportedChainId } =
  require('@cowprotocol/sdk-config')
const { computeOrderUid } = require('@cowprotocol/sdk-contracts-ts')
const {
  AaveFlashLoanType,
  AAVE_ADAPTER_FACTORY_STAGING,
  AAVE_HOOK_ADAPTER_PER_TYPE_STAGING,
  AAVE_POOL_ADDRESS,
} = require('@cowprotocol/sdk-flash-loans')
const { SigningScheme } = require('@cowprotocol/sdk-order-book')
const { AppDataSdk } = require('@cowprotocol/sdk-app-data')

const source = readFileSync(new URL('file://' + __dirname +
  '/../../../docs/cow-protocol/tutorials/cow-swap/flash-loans.mdx'), 'utf8')
const blocks = [...source.matchAll(/^```javascript\n([\s\S]*?)^```$/gm)]
  .map(([, code]) => code)
assert.equal(blocks.length, 5)

async function runFixture() {
  const chainId = SupportedChainId.BASE
  const env = 'staging'
  const settlement = COW_PROTOCOL_SETTLEMENT_CONTRACT_ADDRESS_STAGING[chainId]
  const factory = AAVE_ADAPTER_FACTORY_STAGING[chainId]
  const implementation = AAVE_HOOK_ADAPTER_PER_TYPE_STAGING[AaveFlashLoanType.RepayCollateral][chainId]
  const address = (n) => getAddress(toBeHex(n, 20))
  const owner = address(1), instance = address(2), sellToken = address(3), buyToken = address(4)
  const collateralToken = address(5)
  const example = {
    sellAmount: '1999000000', buyAmount: '1000000000000000000',
    flashLoanAmount: 2000000000n, flashLoanFeeAmount: 1000000n,
    validTo: 2000000000,
  }
  const fail = () => { throw new Error('Unexpected network or transaction call') }
  globalThis.fetch = fail
  const encoded = new Map()
  const read = []
  const mockSignature = '0x' + '11'.repeat(65)
  const calls = []
  let uploaded, sent
  const signer = {
    getAddress: async () => owner,
    sendTransaction: fail,
    signTypedData: async (domain, types, message) => {
      assert.deepEqual(domain, { name: 'AaveV3AdapterFactory', version: '1', chainId, verifyingContract: factory })
      assert.equal(Object.keys(types)[0], 'AdapterOrderSig')
      assert.equal(message.instance, instance)
      assert.equal(message.sellToken, sellToken)
      assert.equal(message.buyToken, buyToken)
      assert.equal(Number(message.validTo), example.validTo)
      assert.equal(message.sellAmount, example.sellAmount)
      assert.equal(message.buyAmount, example.buyAmount)
      assert.equal(message.appData, uploaded.hash)
      calls.push('mock-authorize')
      return mockSignature
    },
  }
  const readContract = async ({ address: target, functionName, args }) => {
    read.push(functionName)
    if (functionName === 'allowance') {
      assert.equal(target, collateralToken)
      assert.deepEqual(args, [owner, instance])
      return example.flashLoanAmount
    }
    assert.equal(functionName, 'getInstanceDeterministicAddress')
    assert.equal(target, factory)
    assert.equal(args[0], implementation)
    assert.equal(args[1].owner, owner)
    assert.equal(args[1].receiver, address(0))
    return instance
  }
  const installAdapter = adapter => {
    adapter.readContract = readContract
    const encode = adapter.utils.encodeFunction.bind(adapter.utils)
    adapter.utils.encodeFunction = (abi, method, args) => {
      const data = encode(abi, method, args)
      encoded.set(data, {
        method, args: new Interface(abi).decodeFunctionData(method, data),
      })
      return data
    }
    setGlobalAdapter(adapter)
  }
  const ethereum = {}
  let walletChain = BigInt(chainId)
  class BrowserProvider {
    constructor(provider) { assert.equal(provider, ethereum) }
    async getNetwork() { return { chainId: walletChain } }
    async getSigner() { return { ...signer, provider: this } }
  }
  class OrderBookApi {
    constructor(options) {
      const { chainId, env } = options
      assert.equal(chainId, SupportedChainId.BASE)
      assert.equal(env, 'staging')
      this.context = { chainId, env }
    }
    async uploadAppData(hash, doc) {
      uploaded = { hash, doc }
      calls.push('mock-upload')
    }
    async sendOrder(body) {
      sent = body
      calls.push('mock-post')
      return computeOrderUid(
        { name: 'Gnosis Protocol', version: 'v2', chainId, verifyingContract: settlement },
        { ...body, appData: body.appDataHash }, instance,
      )
    }
  }
  const substitutions = {
    YOUR_COLLATERAL_UNDERLYING: sellToken,
    YOUR_DEBT_UNDERLYING: buyToken,
    YOUR_COLLATERAL_ATOKEN: collateralToken,
  }
  let code = blocks.join('\n')
  for (const [placeholder, token] of Object.entries(substitutions)) {
    code = code.replace(placeholder, token)
  }
  const overrides = {
    ethers: { BrowserProvider },
    '@cowprotocol/sdk-common': { setGlobalAdapter: installAdapter },
    '@cowprotocol/sdk-order-book': { OrderBookApi },
  }
  const imports = /^import \{([^}]+)\}\s+from '([^']+)'$/gm
  let proceed = true, confirmations = 0
  const bindings = {
    window: { ethereum, confirm: () => { confirmations++; return proceed } },
    Date: { now: () => (example.validTo - 600) * 1000 },
  }
  for (const [, names, specifier] of code.matchAll(imports)) {
    const exports = { ...require(specifier), ...overrides[specifier] }
    for (const name of names.split(',').map(name => name.trim())) {
      assert(name in exports, 'Missing export ' + name)
      bindings[name] = exports[name]
    }
  }
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor
  const run = new AsyncFunction(...Object.keys(bindings),
    code.replace(imports, '') + '\nreturn { result, instanceAddress }')
  const execute = () => run(...Object.values(bindings))

  walletChain = BigInt(SupportedChainId.MAINNET)
  await assert.rejects(execute(), /Use Base/)
  assert.equal(read.length, 0)
  assert.equal(confirmations, 0)
  walletChain = BigInt(chainId)

  const { result, instanceAddress } = await execute()
  const unsigned = result.orderToSign
  assert.equal(instanceAddress, instance)
  assert.equal(confirmations, 1)
  assert.equal(uploaded.hash, unsigned.appData)
  assert.equal(sent.from, instance)
  assert.equal(sent.receiver, instance)
  assert.equal(sent.signingScheme, SigningScheme.EIP1271)
  assert.equal(sent.appData, uploaded.doc)
  assert.equal(sent.appDataHash, unsigned.appData)
  assert.equal(sent.sellAmount, unsigned.sellAmount)
  assert.equal(sent.buyAmount, unsigned.buyAmount)
  assert.equal(sent.feeAmount, '0')
  assert(sent.signature.endsWith(mockSignature.slice(2).padEnd(192, '0')))
  const { hooks, flashloan } = JSON.parse(uploaded.doc).metadata
  assert.deepEqual(flashloan, {
    amount: '2000000000', liquidityProvider: AAVE_POOL_ADDRESS[chainId],
    protocolAdapter: factory, receiver: factory, token: sellToken,
  })
  assert.deepEqual([hooks.pre[0].target, hooks.post[0].target], [factory, instance])
  assert.deepEqual([hooks.pre[0].gasLimit, hooks.post[0].gasLimit], ['300000', '600000'])
  const pre = encoded.get(hooks.pre[0].callData)
  assert.equal(pre.method, 'deployAndTransferFlashLoan')
  const [implementationArg, data] = pre.args
  assert.equal(implementationArg, implementation)
  assert.equal(data.owner, owner)
  assert.equal(data.receiver, instance)
  assert.deepEqual(
    [data.sellAmount, data.buyAmount, data.flashLoanAmount, data.flashLoanFeeAmount,
      data.hookSellTokenAmount, data.hookBuyTokenAmount],
    [1999000000n, 1000000000000000000n, 2000000000n, 1000000n, 2000000000n, 1000000000000000000n],
  )
  assert.equal(data.sellToken, sellToken)
  assert.equal(data.buyToken, buyToken)
  assert.equal(data.validTo, BigInt(example.validTo))
  const post = encoded.get(hooks.post[0].callData)
  assert.equal(post.method, 'repayDebtWithFlashLoan')
  assert.equal(post.args[0].deadline, 0n)
  assert.equal(post.args[0].amount, 0n)
  const sellCap = BigInt(unsigned.sellAmount)
  assert.equal(example.flashLoanAmount - sellCap + data.hookSellTokenAmount,
    example.flashLoanAmount + example.flashLoanFeeAmount)
  assert.equal(unsigned.receiver, instance)
  assert.equal(unsigned.appData, keccak256(toUtf8Bytes(uploaded.doc)))
  assert.equal((await new AppDataSdk().validateAppDataDoc(JSON.parse(uploaded.doc))).success, true)
  assert.deepEqual(read, ['getInstanceDeterministicAddress', 'allowance'])

  assert.deepEqual(calls, ['mock-upload', 'mock-authorize', 'mock-post'])
  proceed = false
  await assert.rejects(execute(), /Declined/)
  assert.equal(confirmations, 2)
  assert.deepEqual(calls, ['mock-upload', 'mock-authorize', 'mock-post'])
  console.log({ instance, uid: result.orderId, appDataHash: unsigned.appData })
  console.log('Base guard, hooks, allowance and mocked EIP-1271 handoff passed.')
}

if (require.main === module) {
  runFixture().catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
}
