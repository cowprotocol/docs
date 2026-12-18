const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const path = require('node:path')
const { test } = require('node:test')
const ts = require('typescript')
const { BigNumber, utils } = require('ethers')
const { domain, computeOrderUid } = require('@cowprotocol/contracts')
const { OrderBookApi } = require('@cowprotocol/sdk-order-book')
const {
  COW_PROTOCOL_SETTLEMENT_CONTRACT_ADDRESS_STAGING: settlements,
  COW_PROTOCOL_VAULT_RELAYER_ADDRESS_STAGING: relayers,
} = require('@cowprotocol/sdk-config')
const config = { chainId: 11155111, settlement: settlements[11155111],
  relayer: relayers[11155111], budget: '120000000000000000',
  sellToken: '0xfff9976782d46cc05630d1f6ebab18b2324d6b14' }

const source = readFileSync(path.join(__dirname,
  '../../../docs/build/guides/trade-from-a-safe.mdx'), 'utf8')
const code = [...source.matchAll(/^\x60\x60\x60typescript\n([\s\S]*?)^\x60\x60\x60$/gm)]
  .map(([, block]) => block).join('\n')
test('the page typechecks with the pinned browser dependencies', () => {
  const file = path.join(__dirname, 'guide.mts')
  const options = { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler, noEmit: true,
    strict: true, skipLibCheck: true }
  const host = ts.createCompilerHost(options)
  const real = host.getSourceFile.bind(host)
  host.getSourceFile = (name, ...args) => name === file
    ? ts.createSourceFile(file, code, options.target, true) : real(name, ...args)
  const diagnostics = ts.getPreEmitDiagnostics(ts.createProgram([file], options, host))
  assert.deepEqual(diagnostics.map(d => ts.flattenDiagnosticMessageText(
    d.messageText, '\n',
  )), [])
})

const { outputText } = ts.transpileModule(code, {
  compilerOptions: { target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS, esModuleInterop: true },
})
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor
const run = new AsyncFunction('require', 'exports', 'document', outputText)
const owner = '0x' + '12'.repeat(20)
const stage = 'https://barn.api.cow.fi/sepolia/api/v1'

async function arrange(t, { lost = false } = {}) {
  const buttons = Object.fromEntries(['approve', 'quote', 'post', 'authorize', 'track']
    .map(id => [id, { disabled: true }]))
  const proposals = [], logs = []
  const allowance = '0'
  let posted
  const book = OrderBookApi.prototype
  t.mock.method(console, 'log', value => logs.push(value))
  t.mock.method(book, 'getQuote', async request => {
    assert.equal(request.from, owner)
    assert.equal(request.receiver, owner)
    assert.equal(request.signingScheme, 'presign')
    assert.equal(request.priceQuality, 'verified')
    assert.equal(request.sellAmountBeforeFee, config.budget)
    assert.equal(request.appDataHash, utils.id(request.appData))
    return { id: 42, verified: true,
      expiration: new Date(Date.now() + 60_000).toISOString(),
      quote: { ...request, sellAmount: '119000000000000000',
        buyAmount: '30000000000000000000', feeAmount: '1000000000000000',
        validTo: Math.floor(Date.now() / 1000) + 3600, partiallyFillable: false },
    }
  })
  t.mock.method(book, 'getOrder', async id => {
    assert.equal(id, posted)
    return { status: 'presignaturePending' }
  })
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, stage + '/orders')
    assert.equal(options.method, 'POST')
    assert.equal(options.redirect, 'error')
    assert.equal(posted, undefined)
    const body = JSON.parse(options.body)
    assert.equal(body.from, owner)
    assert.equal(body.receiver, owner)
    assert.equal(body.sellAmount, config.budget)
    assert.equal(body.buyAmount, '29850000000000000000')
    assert.equal(body.feeAmount, '0')
    assert.equal(body.signature, '0x')
    assert.equal(body.signingScheme, 'presign')
    assert.equal(body.appDataHash, utils.id(body.appData))
    posted = computeOrderUid(domain(config.chainId, config.settlement),
      { ...body, appData: body.appDataHash }, owner)
    assert.equal(logs.at(-1).uid, posted)
    if (lost) throw Error('Lost response')
    return Response.json(posted, { status: 201 })
  })
  class SafeSDK {
    safe = { getInfo: async () => ({ safeAddress: owner, chainId: 11155111 }) }
    txs = { send: async ({ txs }) => {
      proposals.push(txs[0])
      return { safeTxHash: 'fixture-proposal' }
    } }
  }
  class RPC {
    async getNetwork() { return { chainId: 11155111 } }
    async getBlockNumber() { return 100 }
    async getBlock(block) {
      assert.equal(block, 99)
      return { timestamp: 1 }
    }
  }
  class Contract {
    constructor(_address, abi) { this.interface = new utils.Interface(abi) }
    async allowance() { return BigNumber.from(allowance) }
  }
  const load = name => name === '@safe-global/safe-apps-sdk' ? SafeSDK :
    name === 'ethers' ? { utils, providers: { JsonRpcProvider: RPC }, Contract } :
    require(name)
  const program = run(load, {}, { querySelector: id => buttons[id.slice(1)] })
  program.catch(() => {})
  async function click(name) {
    const button = buttons[name]
    for (let i = 0; button.disabled && i < 20; i++) {
      await new Promise(resolve => setImmediate(resolve))
    }
    assert.equal(button.disabled, false, 'Expected active control ' + name)
    button.onclick()
  }
  return { buttons, proposals, logs, postUid: () => posted, program, click }
}

test('the page builds exact approval, reviewed order and Safe authorization', async t => {
  const fixture = await arrange(t)
  const { buttons, proposals, logs, program, click } = fixture
  await click('approve')
  await click('quote')
  assert.equal(proposals[0].to, config.sellToken)
  const abi = new utils.Interface([
    'function approve(address,uint256)',
    'function setPreSignature(bytes,bool)',
  ])
  const [spender, amount] = abi.decodeFunctionData('approve', proposals[0].data)
  assert.equal(spender, config.relayer)
  assert.equal(String(amount), config.budget)
  assert.equal(buttons.authorize.disabled, true)
  await click('post')
  await click('authorize')
  await click('track')
  await program
  assert.equal(proposals[1].to, config.settlement)
  const [uid, signed] = abi.decodeFunctionData('setPreSignature', proposals[1].data)
  assert.equal(uid, fixture.postUid())
  assert.equal(signed, true)
  assert.equal(logs.at(-1).status, 'presignaturePending')
})

test('an uncertain POST leaves authorization disabled and preserves its UID', async t => {
  const { buttons, logs, postUid, proposals, program, click } = await arrange(t, { lost: true })
  await click('approve')
  await click('quote')
  await click('post')
  await assert.rejects(program, /Lost response/)
  assert.equal(logs.at(-1).uid, postUid())
  assert.equal(buttons.authorize.disabled, true)
  assert.equal(buttons.post.disabled, true)
  assert.equal(proposals.length, 1)
})
