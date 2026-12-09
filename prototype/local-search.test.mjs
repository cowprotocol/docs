import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {indexDocument} from './search-index.mjs'
import {searchDocuments} from '../src/search/rank.mjs'

const metadata = {title: 'Quickstart: API', description: 'Order via raw HTTP.', source: '@site/docs/guide.mdx', frontMatter: {}}
const source = [
  '---', 'description: frontmattersecret', '---', '',
  "import helper from './private-import'", '',
  '## Inspect the order {#review}', '',
  'Read the `executionAmount` before continuing.', '',
  '## Build', '', '<Card title="Squads vault" desc="Request a proposal"/>', '',
  '## Build', '', 'Record the signature.',
].join('\n')
const solana = indexDocument({...metadata, permalink: '/preview/build/solana/quickstart-api'}, source, 'Build · Solana')
const evm = indexDocument({...metadata, permalink: '/preview/evm/api'}, 'Compare balances.', 'Build · EVM')
const fixture = [evm, solana]

test('index uses Docusaurus permalinks, heading ids, MDX card text, and excludes frontmatter and imports', () => {
  assert.deepEqual(solana.sections.map(section => section.id), ['', 'review', 'build', 'build-1'])
  assert.equal(searchDocuments(fixture, 'executionAmount')[0].href, solana.url + '#review')
  assert.equal(searchDocuments(fixture, 'request a proposal')[0].href, solana.url + '#build')
  assert.deepEqual(searchDocuments(fixture, 'frontmattersecret'), [])
  assert.deepEqual(searchDocuments(fixture, 'private-import'), [])
})

test('same-title pages surface their chain, return their original base path, and appear once', () => {
  assert.equal(searchDocuments(fixture, 'Solana quickstart API')[0].href, solana.url)
  assert.equal(searchDocuments(fixture, 'EVM quickstart API')[0].href, evm.url)
  assert.deepEqual(searchDocuments(fixture, 'quickstart: API').map(hit => hit.area).sort(), ['Build · EVM', 'Build · Solana'])
  assert.equal(searchDocuments(fixture, 'quickstart', 1).length, 1)
  for (const empty of ['', '   ', '---', 'missing-word']) assert.deepEqual(searchDocuments(fixture, empty), [])
})

async function buildSearchIndex(docs, siteDir = fileURLToPath(new URL('../', import.meta.url))) {
  const {default: plugin} = await import('./local-search.cjs')
  let index
  await plugin({siteDir, baseUrl: '/preview/'}).allContentLoaded({
    allContent: {'docusaurus-plugin-content-docs': {default: {loadedVersions: [{docs}]}}},
    actions: {createData: (_name, data) => { index = JSON.parse(data) }},
  })
  return index
}

test('the index excludes draft, unlisted, merged and removed documents', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'docs-search-filter-'))
  t.after(() => rm(dir, {recursive: true, force: true}))
  await mkdir(join(dir, 'src/prototype'), {recursive: true})
  await mkdir(join(dir, 'docs'))
  await writeFile(join(dir, 'docs/guide.mdx'), source)
  await writeFile(join(dir, 'src/prototype/map.json'), JSON.stringify({
    pages: {merged: {kind: 'merged'}, removed: {kind: 'removed'}},
    tabLabels: {},
  }))
  const docs = [
    {...metadata, id: 'guide', permalink: '/preview/guide'},
    {...metadata, id: 'hidden', unlisted: true},
    {...metadata, id: 'draft', draft: true},
    {...metadata, id: 'merged'},
    {...metadata, id: 'removed'},
  ]
  const index = await buildSearchIndex(docs, dir)
  assert.deepEqual(index.map(doc => doc.url), ['/preview/guide'])
})

test('results show the canonical sidebar group, retaining chain labels and pages outside groups', async () => {
  const cases = [
    ['build/README', 'Build · EVM › Get started'],
    ['build/solana/README', 'Build · Solana › Get started'],
    ['cow-protocol/reference/apis/orderbook/get-api-v1-orders-uid', 'Reference › APIs'],
    ['reference/README', 'Reference'],
    ['README', 'Documentation'],
  ]
  const docs = cases.map(([id]) => ({
    ...metadata, id, permalink: '/preview/' + id, source: '@site/docs/' + id + '.mdx',
  }))
  const hits = searchDocuments(await buildSearchIndex(docs), 'quickstart: API')
  assert.deepEqual(new Map(hits.map(hit => [hit.href, hit.sectionPath])),
    new Map(cases.map(([id, sectionPath]) => ['/preview/' + id, sectionPath])))
})

test('browser discovery requires a configured origin and emits an absolute same-site template', async t => {
  const {default: plugin} = await import('./local-search.cjs')
  const {readFile} = await import('node:fs/promises')
  const dir = await mkdtemp(join(tmpdir(), 'docs-search-provider-'))
  t.after(() => rm(dir, {recursive: true, force: true}))
  const base = {baseUrl: '/review/'}
  for (const [options, expectedOrigin] of [
    [{}, 'http://127.0.0.1:3241'],
    [{providerOrigin: 'https://team-preview.example:8443'}, 'https://team-preview.example:8443'],
  ]) {
    const provider = plugin(base, options)
    const head = provider.injectHtmlTags().headTags ?? []
    assert.deepEqual(head.map(tag => tag.attributes.href), options.providerOrigin ? ['/review/opensearch.xml'] : [])
    await provider.postBuild({outDir: dir})
    const xml = await readFile(join(dir, 'opensearch.xml'), 'utf8')
    const [, template] = xml.match(/template="([^"]+)"/)
    assert.equal(template, expectedOrigin + '/review/search?q={searchTerms}')
    const result = new URL(template.replace('{searchTerms}', encodeURIComponent('Solana SDK')))
    assert.equal(result.origin, expectedOrigin)
    assert.equal(result.searchParams.get('q'), 'Solana SDK')
  }
  assert.throws(() => plugin(base, {providerOrigin: 'https://example.com/other/'}), /DOCS_SEARCH_ORIGIN/)
})

test('articles do not send signing queries to the cancellation format', () => {
  const signing = indexDocument({...metadata, permalink: '/signing', title: 'Order signing'}, 'Sign the order.', 'Reference')
  const cancel = indexDocument({...metadata, permalink: '/cancel', title: 'Cancel or replace an order'},
    '## Endpoint and signature formats\n\nSign an order cancellation.', 'Build · EVM')
  for (const query of ['sign an order', 'sign the order', 'sign order']) {
    assert.equal(searchDocuments([cancel, signing], query)[0].href, signing.url)
  }
  assert.deepEqual(searchDocuments([cancel, signing], 'an'), [])
})

test('inline code, imported code and excerpts are indexed where they are displayed', async () => {
  const {readFile} = await import('node:fs/promises')
  const siteDir = fileURLToPath(new URL('../', import.meta.url))
  async function index(file, url) {
    const source = await readFile(new URL('../docs/' + file, import.meta.url), 'utf8')
    return indexDocument({...metadata, source: '@site/docs/' + file, permalink: url}, source, 'Build · EVM', siteDir)
  }
  const api = await index('cow-protocol/integrate/api.mdx', '/api')
  const flash = await index('cow-protocol/tutorials/cow-swap/flash-loans.mdx', '/flash')
  const landing = indexDocument({...metadata, permalink: '/'}, [
    "import {swap} from '@site/src/components/prototype/snippets'", '',
    '<CodeBlock>{swap}</CodeBlock>',
  ].join('\n'), 'Documentation', siteDir)
  const results = searchDocuments([flash, api], 'signTypedData')
  assert.deepEqual(results.map(hit => hit.href), ['/api#build-and-authorize-the-http-request'])
  assert.match(results[0].snippet, /signTypedData/)
  const excerpt = flash.sections.find(section => section.text.includes('flashSdk.getOrderPostingSettings('))
  assert.ok(excerpt)
  assert.doesNotMatch(excerpt.text, /async function runFixture\(/)
  assert.ok(landing.sections.some(section => section.text.includes('new TradingSdk(')))
})
