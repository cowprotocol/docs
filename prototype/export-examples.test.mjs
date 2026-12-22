import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {fileURLToPath} from 'node:url'
import {escapeMarkdownHeadingIds} from '@docusaurus/utils'
import {cleanMarkdownContent} from 'docusaurus-plugin-llms/lib/content.js'
import {exportExamples} from './export-examples.mjs'
import {parseDocument} from './search-index.mjs'

const siteDir = fileURLToPath(new URL('../', import.meta.url))
const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8')

function render(source, file = 'example.mdx') {
  const input = escapeMarkdownHeadingIds(source)
  const tree = parseDocument({source: file, frontMatter: {}}, input)
  const edits = exportExamples(tree, siteDir)
  let result = input
  for (const {start, end, text} of [...edits].reverse()) {
    result = result.slice(0, start) + text + result.slice(end)
  }
  return {edits, result}
}

test('all displayed imports survive Markdown cleanup as fenced source', () => {
  const config = ['typescript', 'widget/src/config.ts']
  const dom = ['typescript', 'widget/src/dom.ts']
  const pages = {
    'README.mdx': [['ts', 'swap.ts']],
    'cow-protocol/integrate/widget.mdx': [config],
    'cow-protocol/integrate/x402.mdx': [['javascript', 'x402/inspect.mjs']],
    'cow-protocol/tutorials/widget/widget.mdx': [config, dom],
    'build/widget/events-and-wallet-provider.mdx': [
      ['typescript', 'widget/src/events.ts'], ['tsx', 'widget/src/ReactWidget.tsx'], dom,
    ],
    'build/advanced/programmatic-orders/custom-conditional-order.mdx': [
      ['solidity', 'evm-custom-conditional/FixedWindowSell.sol'],
    ],
    'build/advanced/programmatic-orders/relay-and-monitor.mdx': [
      ['javascript', 'evm-conditional-relay/fixture.cjs'],
    ],
  }
  for (const [file, examples] of Object.entries(pages)) {
    const {edits, result} = render(read('docs/' + file))
    assert.equal(edits.length, examples.length, file)
    assert.doesNotMatch(result, /<\/?CodeBlock/)
    const markdown = cleanMarkdownContent(result, true, true)
    for (const [language, path] of examples) {
      const snippet = path === 'swap.ts'
        ? read('src/components/prototype/snippets.ts').match(/export const swap = `([\s\S]*?)`/)[1]
        : read('static/code-examples/' + path)
      const title = path.split('/').at(-1)
      const expected = title + '\n\n```' + language + '\n' + snippet.trimEnd() + '\n```'
      assert.ok(markdown.includes(expected), file + ': ' + title)
    }
  }
})

test('all contract pages export Markdown links in tables, lists and standalone expressions', () => {
  const pages = {
    'contracts/core/README.mdx': [3, 36],
    'contracts/periphery/README.mdx': [7, 48],
    'core/signing_schemes.mdx': [5, 15],
  }
  for (const [file, [calls, links]] of Object.entries(pages)) {
    const {edits, result} = render(read('docs/cow-protocol/reference/' + file))
    assert.equal(edits.length, calls)
    assert.doesNotMatch(result, /\{explorerLinks/)
    const urls = edits.flatMap(edit => [...edit.text.matchAll(/\]\((https:\/\/[^)]+)\)/g)].map(m => m[1]))
    assert.equal(urls.length, links)
    const markdown = cleanMarkdownContent(result, true, true)
    assert.doesNotMatch(markdown, /\[Linea\]\(|lineascan\.build/i, file)
    for (const url of urls) assert.ok(markdown.includes(url))
    if (file.startsWith('core/')) {
      assert.ok(markdown.includes('[Ethereum](https://etherscan.io/address/0x9008D19f58AAbD9eD0D60971565AA8510560ab41/#readContract#F2)'))
      assert.ok(markdown.includes('- [Sepolia](https://sepolia.etherscan.io/address/0x59Ffd6c1823F212D49887230f155A35451FdDbfa/#readContract#F1)'))
    } else {
      assert.match(markdown, /\[Robinhood\]\(https:\/\/robin\.etherscan\.io\/address\/0x[\da-fA-F]{40}\/#code\)/)
    }
  }
})

test('offset edits preserve surrounding text, code literals and unrelated expressions', () => {
  const before = '🌐 `{explorerLinks()}` {other}\r\n\r\n'
  const after = '\r\n\r\nEnd.'
  const input = before + '<CodeBlock language="js">{" abc ".trim().slice(1) + "```"}</CodeBlock>' + after
  assert.equal(render(input).result, before + '````js\nbc```\n````' + after)
  assert.deepEqual(render(input, 'example.md').edits, [])
})

test('unsupported code and dynamic chain expressions fail without executing MDX', () => {
  assert.throws(() => render('<CodeBlock>{run()}</CodeBlock>'), /Unresolved CodeBlock/)
  assert.throws(() => render('{explorerLinks(getChain(), "0x0")}'), /string literal/)
  assert.throws(() => render('{explorerLinks("Unknown", "0x0")}'), /not known/)
  assert.throws(() => render("import x from '!!raw-loader!@site/static/code-examples/../../package.json'\n\n<CodeBlock>{x}</CodeBlock>"), /Unexpected raw code path/)
})
