import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
import { parse } from 'yaml'
import { ORDER_BOOK_DOC_ID, renderOrderBookReference } from './render-order-book.mjs'
import { SOLANA_ORDER_BOOK_DOC_ID, renderSolanaOrderBookReference } from './render-solana-order-book.mjs'

const root = new URL('../docs/', import.meta.url)
const escapePattern = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const readDoc = id => readFileSync(new URL(id + '.mdx', root), 'utf8')
const sidebars = JSON.parse(readFileSync(new URL('../sidebars.generated.json', import.meta.url), 'utf8'))
const apis = sidebars.reference.find(item => item.label === 'APIs')
const map = JSON.parse(readFileSync(new URL('../src/prototype/map.json', import.meta.url), 'utf8'))

const references = [
  {
    chain: 'EVM', count: 24, docId: ORDER_BOOK_DOC_ID, snapshot: 'orderbook-evm.yml',
    pinPath: '5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/orderbook/openapi.yml',
    render: renderOrderBookReference,
  },
  {
    chain: 'Solana', count: 13, docId: SOLANA_ORDER_BOOK_DOC_ID, snapshot: 'orderbook-solana.yml',
    pinPath: '24756395572d2ab503fe595da5ad103fb73a9082/crates/solana-orderbook/openapi.yml',
    render: renderSolanaOrderBookReference,
  },
]

function section(content, heading) {
  return content.split('## ' + heading + '\n')[1]?.split('\n## ')[0] ?? ''
}

for (const { chain, count, docId, snapshot, pinPath, render } of references) {
  const text = readFileSync(new URL('./openapi/' + snapshot, import.meta.url), 'utf8')
  const lines = text.split('\n')
  const spec = parse(text)
  const operations = Object.entries(spec.paths).flatMap(([path, item]) =>
    Object.entries(item).filter(([, value]) => value.operationId).map(([method, operation]) => ({
      path, method: method.toUpperCase(), operation, parameters: [...(item.parameters ?? []), ...(operation.parameters ?? [])],
    })),
  )
  const rendered = render()
  const pinnedAnchor = escapePattern('https://github.com/cowprotocol/services/blob/' + pinPath) + '#L(\\d+)-L(\\d+)'
  const pageFor = operation => rendered.pages.find(page => page.content.includes('Operation ID `' + operation.operationId + '`'))

  function checkSchemas(content, node) {
    if (!node || typeof node !== 'object') return
    if (node.$ref) {
      const name = node.$ref.split('/').at(-1)
      const anchor = content.match(new RegExp('\\[`' + escapePattern(name) + '`\\]\\(' + pinnedAnchor + '\\)'))
      assert.ok(anchor, 'Missing ' + chain + ' schema link for ' + name)
      const [, start, end] = anchor.map(Number)
      assert.match(lines[start - 2], new RegExp('^    ' + escapePattern(name) + ':'))
      assert.ok(end >= start)
    }
    for (const value of Object.values(node)) checkSchemas(content, value)
  }

  test('every pinned ' + chain + ' operation has one unique generated page and a matching method link', () => {
    assert.equal(operations.length, count)
    assert.equal(rendered.pages.length, operations.length)
    assert.equal(new Set(rendered.pages.map(page => page.id)).size, operations.length)
    const landing = rendered.index?.content ?? readDoc(docId)
    const methodLinks = [...landing.matchAll(new RegExp('\\[`([^`]+)`\\]\\(/(' + docId + '/[^)]+)\\)', 'g'))]
    assert.equal(methodLinks.length, operations.length)
    for (const { path, method, operation } of operations) {
      const pages = rendered.pages.filter(page => page.content.includes('Operation ID `' + operation.operationId + '`'))
      assert.equal(pages.length, 1, operation.operationId)
      const [page] = pages
      const slug = [method, ...path.split('/').filter(Boolean)].join('-').replace(/[{}]/g, '').replaceAll('_', '-').toLowerCase()
      assert.equal(page.id, docId + '/' + slug)
      assert.ok(page.content.includes('**`' + method + ' ' + path + '`**'))
      assert.deepEqual(methodLinks.filter(match => match[2] === page.id).map(match => match[1]), [method + ' ' + path])
      const operationLink = page.content.match(new RegExp('\\[Pinned operation\\]\\(' + pinnedAnchor + '\\)'))
      assert.ok(operationLink)
      assert.equal(lines[Number(operationLink[1]) - 1].trim(), 'operationId: ' + operation.operationId)
      assert.ok(Number(operationLink[2]) >= Number(operationLink[1]))
    }
  })

  test(chain + ' parameters, request bodies, response statuses and schemas match the pin', () => {
    for (const { operation, parameters } of operations) {
      const page = pageFor(operation)
      const params = section(page.content, 'Parameters')
      assert.equal([...params.matchAll(/^\| `.*` \| (query|path|header|cookie) \| /gm)].length, parameters.length)
      for (const parameter of parameters) {
        const row = params.split('\n').find(line => line.startsWith('| `' + parameter.name + '` | ' + parameter.in + ' | ' + (parameter.required ? 'Yes' : 'No') + ' |'))
        assert.ok(row, parameter.name)
        checkSchemas(row, parameter.schema)
        for (const [key, label] of [['minimum', 'min'], ['maximum', 'max'], ['default', 'default']]) {
          if (parameter.schema[key] !== undefined) assert.ok(row.includes(label + ' ' + parameter.schema[key]))
        }
      }
      const request = section(page.content, 'Request body')
      assert.equal(Boolean(request), Boolean(operation.requestBody))
      if (operation.requestBody) {
        assert.ok(request.includes(operation.requestBody.required ? 'Required.' : 'Optional.'))
        for (const [media, { schema }] of Object.entries(operation.requestBody.content)) {
          assert.ok(request.includes('`' + media + '`'))
          checkSchemas(request, schema)
          if (chain === 'Solana') {
            const body = schema.$ref ? spec.components.schemas[schema.$ref.split('/').at(-1)] : schema
            if (!schema.$ref) assert.match(request, new RegExp('\\[Request schema\\]\\(' + pinnedAnchor + '\\)'))
            for (const [field, shape] of Object.entries(body.properties)) {
              const row = request.split('\n').find(line => line.startsWith('| `' + field + '` | ' + (body.required.includes(field) ? 'Yes' : 'No') + ' |'))
              assert.ok(row, field)
              checkSchemas(row, shape)
              if (shape.nullable) assert.ok(row.includes('nullable'), field)
            }
          }
        }
      }

      const responses = section(page.content, 'Responses')
      const codes = [...responses.matchAll(/^\| `(\d+)` \|/gm)].map(match => match[1])
      assert.deepEqual(codes, Object.keys(operation.responses), operation.operationId)
      for (const [status, response] of Object.entries(operation.responses)) {
        const row = responses.split('\n').find(line => line.startsWith('| `' + status + '` |'))
        for (const media of Object.keys(response.content ?? {})) assert.ok(row.includes('`' + media + '`'))
        checkSchemas(row, response.content)
      }
      assert.equal(page.content.includes('**Deprecated.**'), Boolean(operation.deprecated))
    }
  })

  test(chain + ' generated documents and sidebar match a repeatable render', () => {
    assert.deepEqual(render(), rendered)
    const files = rendered.index ? [...rendered.pages, rendered.index] : rendered.pages
    for (const file of files) {
      assert.equal(readDoc(file.id), file.content, file.id)
      assert.doesNotMatch(file.content, /[^\S\n]+$/m, file.id)
    }
    const folder = readdirSync(new URL(docId + '/', root))
    assert.deepEqual(folder.sort(), files.map(({ id }) => id.split('/').at(-1) + '.mdx').sort())
    const category = apis.items.find(item => item.link?.id === docId)
    assert.deepEqual(category.items.map(item => item.id), rendered.pages.map(page => page.id))
    for (const page of rendered.pages) {
      assert.equal(map.pages[page.id].kind, 'real')
      assert.equal(map.titles[page.id], page.title)
    }
  })
}

test('EVM-specific response overrides stay on EVM pages', () => {
  const evm = renderOrderBookReference()
  const stream = evm.pages.find(page => page.content.includes('Operation ID `quoteStream`'))
  const row = section(stream.content, 'Responses').split('\n').find(line => line.startsWith('| `200` |'))
  assert.match(row, /Quote events carry `OrderQuoteResponse` JSON in `data`/)
  assert.match(row, /terminal SSE event named `error` carries a `PriceEstimationError` body in `data`/)
  assert.match(row, /post_quote_stream\.rs#L21-L48/)

  for (const page of renderSolanaOrderBookReference().pages) {
    assert.match(page.content, /keeping its `\/solana` suffix/)
    assert.doesNotMatch(page.content, /EVM 56-byte|EIP-712|terminal SSE|#evm-settlement-and-vault-relayer|\/crates\/orderbook\//)
  }
})

test('the sponsored POST and fill reads keep distinct Solana evidence', () => {
  const { pages } = renderSolanaOrderBookReference()
  const create = pages.find(page => page.id.endsWith('/post-api-v1-orders')).content
  assert.match(create, /use the funder as transaction fee payer and `CreateOrder` rent payer/)
  assert.match(create, /Owner-funded creation and cancellation use Solana transactions/)
  const trades = pages.find(page => page.id.endsWith('/get-api-v2-trades')).content
  assert.match(trades, /Set exactly one of `owner` or `orderUid`/)
  assert.match(trades, /Use `txSignature` and `instructionIndex` to distinguish fills/)
})
