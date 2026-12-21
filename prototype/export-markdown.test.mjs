import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp, readFile, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import documentExports from './document-exports.cjs'

test('the index, individual pages and full export use the same published content', async t => {
  const outDir = await mkdtemp(join(tmpdir(), 'docs-markdown-'))
  t.after(() => rm(outDir, {recursive: true, force: true}))
  const siteDir = fileURLToPath(new URL('../', import.meta.url))
  const siteConfig = {title: 'Docs', tagline: 'Test', url: 'https://docs.example'}
  const plugin = documentExports({siteConfig, siteDir})
  const docs = ['swap', 'limit', 'twap', 'widget'].map(name => ({
    id: name, title: name, permalink: '/' + name, frontMatter: {},
    source: '@site/docs/cow-protocol/' + (name === 'widget' ? 'integrate/widget' : 'tutorials/cow-swap/' + name) + '.mdx',
  }))
  docs.push({id: 'draft', draft: true}, {id: 'unlisted', unlisted: true})
  await plugin.allContentLoaded({
    allContent: {'docusaurus-plugin-content-docs': {default: {loadedVersions: [{docs}]}}},
    actions: {createData() {}},
  })
  await plugin.postBuild({outDir})
  const read = file => readFile(join(outDir, file), 'utf8')
  const index = await read('llms.txt')
  const full = await read('llms-full.txt')
  assert.doesNotMatch(index, /draft|unlisted/)
  assert.doesNotMatch(full, /\{props\.|<Image |!!raw-loader/)
  for (const [page, text] of [
    ['swap', "GPv2VaultRelayer's address"],
    ['twap', "Vault Relayer's address"],
    ['swap', '](/img/cowswap/swap_off-chain-cancellation.png)'],
    ['limit', '](/img/cowswap/limit_cancel_confirm-detail.png)'],
    ['limit', '[Full screenshot](/img/cowswap/limit_cancel_confirm.png)'],
    ['widget', '## 2. Mount the Widget {#quick-start-example}'],
    ['widget', (await readFile(join(siteDir, 'static/code-examples/widget/src/config.ts'), 'utf8')).trim()],
  ]) {
    assert.ok(index.includes('](/' + page + '.md)'))
    assert.ok((await read(page + '.md')).includes(text), page)
    assert.ok(full.includes(text), page)
  }
})
