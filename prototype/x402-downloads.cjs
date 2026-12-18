const {mkdir, readFile, writeFile} = require('node:fs/promises')
const path = require('node:path')

// Publish the same fenced examples exercised by the offline x402 tests.
// Keep the original .mts download URLs usable by clients that don't follow redirects.
module.exports = function x402Downloads({siteDir}) {
  return {
    name: 'x402-downloads',
    async postBuild({outDir}) {
      const page = await readFile(path.join(siteDir, 'docs/cow-protocol/integrate/x402-recovery.mdx'), 'utf8')
      const dir = path.join(outDir, 'code-examples/x402')
      await mkdir(dir, {recursive: true})
      for (const [name, anchor, count] of [
        ['quote', 'complete-quote-example', 2],
        ['withdraw', 'withdraw-unused-funds', 1],
      ]) {
        const section = page.split('{#' + anchor + '}')[1]?.split(/^## /m)[0] ?? ''
        const blocks = [...section.matchAll(/^```javascript\r?\n([\s\S]*?)^```\r?$/gm)]
        if (blocks.length !== count) throw new Error('Check the x402 example at #' + anchor)
        const setup = '// Setup: https://docs.cow.fi/cow-protocol/integrate/x402-recovery#' + anchor + '\n'
        const dependency = name === 'quote' ? '// Save the current /code-examples/x402/inspect.mjs alongside this file.\n' : ''
        const source = setup + dependency + blocks.map(([, code]) => code).join('\n')
        for (const ext of ['mjs', 'mts']) await writeFile(path.join(dir, name + '.' + ext), source)
      }
    },
  }
}
