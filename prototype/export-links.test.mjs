import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readdirSync, readFileSync} from 'node:fs'
import {escapeMarkdownHeadingIds} from '@docusaurus/utils'
import {exportLinks, resolveUrl} from './export-links.mjs'
import {parseDocument} from './search-index.mjs'

const documents = [
  {id: 'build/README', source: '@site/docs/build/README.mdx', permalink: '/build/'},
  {id: 'build/get-started/api-access', source: '@site/docs/build/get-started/api-access.mdx', permalink: '/build/get-started/api-access'},
  {id: 'cow-protocol/integrate/sdk', source: '@site/docs/cow-protocol/integrate/sdk.mdx', permalink: '/cow-protocol/integrate/sdk'},
  {id: 'cow-protocol/README', source: '@site/docs/cow-protocol/README.mdx', permalink: '/cow-protocol/'},
  {id: 'governance/fees/fees', source: '@site/docs/governance/fees/fees.md', permalink: '/governance/fees/'},
]
const buildDoc = documents[0]
const sdkDoc = documents[2]

function apply(source, edits) {
  let output = source
  for (const {start, end, text} of [...edits].reverse()) output = output.slice(0, start) + text + output.slice(end)
  return output
}

function exported(source, doc = buildDoc, mdx = true) {
  const tree = parseDocument({...doc, frontMatter: {format: mdx ? 'mdx' : 'md'}}, source)
  return apply(source, exportLinks(tree, doc, documents, source))
}

test('resolves relative document files to permalinks and keeps queries, fragments and titles', () => {
  const source = [
    'See [API access](./get-started/api-access.mdx#need-higher-limits "Limits") and',
    '[fees](../governance/fees/fees.md?tab=evm#volume-fee).',
    '',
    'Use [the SDK][sdk].',
    '',
    '[sdk]: ../cow-protocol/integrate/sdk.mdx#install "SDK"',
  ].join('\n')
  assert.equal(exported(source), [
    'See [API access](/build/get-started/api-access#need-higher-limits "Limits") and',
    '[fees](/governance/fees?tab=evm#volume-fee).',
    '',
    'Use [the SDK][sdk].',
    '',
    '[sdk]: /cow-protocol/integrate/sdk#install "SDK"',
  ].join('\n'))
})

test('link text containing brackets and parentheses does not shift the destination', () => {
  const source = 'Read [the `f(x)` [beta] guide](./get-started/api-access.mdx).'
  assert.equal(exported(source), 'Read [the `f(x)` [beta] guide](/build/get-started/api-access).')
})

test('leaves external, absolute, asset and unknown targets unchanged', () => {
  const source = [
    '[a](https://cow.fi/x.md) [b](/build/guides/native-tokens)',
    '[d](./diagram.png) [e](./missing.mdx) [f](mailto:team@example.com)',
  ].join('\n')
  assert.equal(exported(source), source)
})

test('normalizes pathname links and resolves extensionless relative paths against the permalink', () => {
  assert.equal(exported('[c](#local)'), '[c](/build#local)')
  const source = '[index](pathname:///llms.txt) [full](pathname:///llms-full.txt) [up](../guides/x#y) [here](./widget?a=1)'
  assert.equal(exported(source, sdkDoc),
    '[index](/llms.txt) [full](/llms-full.txt) [up](/cow-protocol/guides/x#y) [here](/cow-protocol/integrate/widget?a=1)')
  // trailingSlash: false serves /build/ at /build, so its relative links resolve from the site root.
  assert.equal(resolveUrl('./get-started', buildDoc, documents), '/get-started')
  assert.equal(resolveUrl('../x', {permalink: '/'}, documents), '/x')
})

test('a README permalink with a trailing slash resolves extensionless links like the rendered page', () => {
  const file = 'cow-protocol/reference/contracts/core/README.mdx'
  const raw = readFileSync(new URL('../docs/' + file, import.meta.url), 'utf8')
  const source = escapeMarkdownHeadingIds(raw)
  // Docusaurus metadata gives this README the permalink with a trailing slash.
  const core = {id: 'cow-protocol/reference/contracts/core/README', source: '@site/docs/' + file,
    permalink: '/cow-protocol/reference/contracts/core/', frontMatter: {}}
  assert.match(source, /\]\(\.\.\/core\/auctions\/rewards\)/)
  const output = apply(source, exportLinks(parseDocument(core, source), core, documents, source))
  assert.match(output, /\]\(\/cow-protocol\/reference\/core\/auctions\/rewards\)/)
  assert.doesNotMatch(output, /contracts\/core\/auctions/)
})

test('expands cards, doc links and track banners with their titles, descriptions and targets', () => {
  const source = [
    '<Cards cols={2}>',
    '  <Card icon="code" title="TypeScript SDK" desc="Quote, authorize and track [EVM] orders." doc="cow-protocol/integrate/sdk" />',
    '  <Card compact icon="api" title="API access" doc="build/get-started/api-access" />',
    '</Cards>',
    '',
    '<Card title="External" desc="Outside the docs." to="https://cow.fi" />',
    '',
    '<div className="cow-footnote">',
    '  See the <DocLink doc="cow-protocol/README">protocol overview</DocLink> and [fees](../governance/fees/fees.md).',
    '</div>',
    '',
    '<TrackBanner icon="solana" title="Building on Solana?" desc="Use the dedicated track." label="Start building" doc="build/README" />',
  ].join('\n')
  assert.equal(exported(source), [
    '- [TypeScript SDK](/cow-protocol/integrate/sdk) — Quote, authorize and track [EVM] orders.',
    '- [API access](/build/get-started/api-access)',
    '',
    '- [External](https://cow.fi) — Outside the docs.',
    '',
    '<div className="cow-footnote">',
    '  See the [protocol overview](/cow-protocol) and [fees](/governance/fees).',
    '</div>',
    '',
    '**Building on Solana?** Use the dedicated track. [Start building](/build)',
  ].join('\n'))
})

test('replaces the hero with a heading, lead, action links and flow steps', () => {
  const source = [
    '<Hero',
    '  eyebrow="CoW Protocol documentation"',
    '  title="Build on CoW Protocol"',
    '  lead="Intent-based trading."',
    '  actions={',
    '    <>',
    '      <Action primary doc="build/README" label="Start building" />',
    '      <Action doc="cow-protocol/README" label="How it works" />',
    '    </>',
    '  }',
    '>',
    '  <Flow>',
    '    <FlowStep icon="sign" title="Authorize an intent" desc="Choose assets." />',
    '    <FlowStep icon="gavel" title="Solvers compete" desc="Solvers propose fills." />',
    '  </Flow>',
    '</Hero>',
    '',
    'After.',
  ].join('\n')
  assert.equal(exported(source), [
    '## Build on CoW Protocol',
    '',
    'Intent-based trading.',
    '',
    '[Start building](/build) · [How it works](/cow-protocol)',
    '',
    '1. **Authorize an intent** — Choose assets.',
    '2. **Solvers compete** — Solvers propose fills.',
    '',
    'After.',
  ].join('\n'))
})

test('leaves components with unknown targets for the caller and plain Markdown parses too', () => {
  const source = '<Card title="Gone" doc="missing/page" />'
  assert.equal(exported(source), source)
  assert.equal(exported('[x](./get-started/api-access.mdx)', buildDoc, false), '[x](/build/get-started/api-access)')
  assert.throws(() => exportLinks({}, buildDoc, documents), TypeError)
})

test('every docs page exports without relative document links or navigation components', () => {
  const root = new URL('../docs/', import.meta.url)
  const files = readdirSync(root, {recursive: true})
    .filter(file => /\.mdx?$/.test(file) && !file.split('/').some(part => part.startsWith('_')))
  const pages = files.map(file => {
    const id = file.replace(/\.mdx?$/, '')
    return {id, source: '@site/docs/' + file, permalink: '/p/' + id, frontMatter: {}}
  })
  let relative = 0, components = 0
  for (const page of pages) {
    const raw = readFileSync(new URL(page.source.slice('@site/docs/'.length), root), 'utf8')
    // Parse exactly as the exporter does: escape Docusaurus heading IDs, then use the shared parser.
    const source = escapeMarkdownHeadingIds(raw)
    const output = apply(source, exportLinks(parseDocument(page, source), page, pages, source))
    relative += (source.match(/\]\(\.{1,2}\/[^)]*\.mdx?[)#?]/g) ?? []).length
    components += (source.match(/<(Hero|Cards?|TrackBanner|DocLink)\b/g) ?? []).length
    assert.doesNotMatch(output, /\]\(\.{1,2}\/[^)]*\.mdx?[)#?]/, page.source)
    assert.doesNotMatch(output, /<(Hero|Cards?|Action|TrackBanner|DocLink)\b/, page.source)
    for (const id of source.matchAll(/doc="([^"]+)"/g)) assert.ok(output.includes('/p/' + id[1] + ')'), page.source + ' ' + id[1])
  }
  assert.ok(relative > 100 && components > 5, `checked ${relative} relative links and ${components} components`)
})

test('each legacy .md export redirects alongside its consolidated HTML route', () => {
  const {redirects} = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'))
  const legacy = [
    '/cow-protocol/integrate',
    '/cow-protocol/integrate/rate-limits',
    '/cow-protocol/concepts/benefits/trade-any-intent',
    '/cow-protocol/concepts/benefits/additional-benefits',
    '/cow-protocol/concepts/how-it-works/protocol-vs-swap',
    '/cow-protocol/reference/core/auctions',
  ]
  for (const route of legacy) {
    const html = redirects.filter(rule => rule.source === route)
    const md = redirects.filter(rule => rule.source === route + '.md')
    assert.equal(html.length, 1, route)
    assert.equal(md.length, 1, route + '.md')
    const destination = html[0].destination.replace(/#.*$/, '').replace(/\/$/, '')
    assert.equal(md[0].destination, destination + '.md')
    assert.equal(md[0].statusCode, 301)
  }
})
