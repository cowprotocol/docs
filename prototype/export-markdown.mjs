import {readFile} from 'node:fs/promises'
import path from 'node:path'
import {escapeMarkdownHeadingIds} from '@docusaurus/utils'
// Use the pinned plugin's formatters after resolving site-specific MDX.
// Running its directory scanner separately would overwrite the prepared pages.
import {cleanMarkdownContent, resolvePartialImports} from 'docusaurus-plugin-llms/lib/content.js'
import {generateIndividualMarkdownFiles, generateLLMFile} from 'docusaurus-plugin-llms/lib/generator.js'
import {buildImageAssetMap, rewriteRelativeImageUrls} from 'docusaurus-plugin-llms/lib/images.js'
import {parseDocument} from './search-index.mjs'
import {exportExamples} from './export-examples.mjs'
import {exportLinks} from './export-links.mjs'

async function preparePage(doc, documents, {siteDir, siteConfig, outDir}, assets) {
  const file = path.join(siteDir, doc.source.slice('@site/'.length))
  // Match the source used by the parser, including Docusaurus custom heading IDs.
  const raw = await readFile(file, 'utf8')
  const source = escapeMarkdownHeadingIds(await resolvePartialImports(raw, file, new Set(), siteDir))
  const tree = parseDocument(doc, source)
  const edits = [...exportLinks(tree, doc, documents, source), ...exportExamples(tree, siteDir)]
  const first = tree.children[0]
  let cursor = first?.type === 'yaml' ? first.position.end.offset : 0
  let body = ''
  for (const {start, end, text} of edits.sort((a, b) => a.start - b.start)) {
    if (start < cursor || end < start || end > source.length) {
      throw new Error('Invalid Markdown replacement in ' + doc.source + ' at ' + start)
    }
    body += source.slice(cursor, start) + text
    cursor = end
  }
  body += source.slice(cursor)
  const cleaned = cleanMarkdownContent(body.replace(/^(#{1,6} .*?)\\\{#/gm, '$1{#'), true, true)
  return {
    title: doc.title,
    description: doc.description,
    path: doc.source,
    url: new URL(doc.permalink, siteConfig.url).href,
    routeResolved: true,
    content: await rewriteRelativeImageUrls(cleaned, file, assets, '/', outDir, siteDir),
  }
}

export async function writeMarkdown(documents, context) {
  const {siteConfig, outDir} = context
  const assets = await buildImageAssetMap(outDir)
  const pages = await Promise.all(documents.map(doc => preparePage(doc, documents, context, assets)))
  const files = await generateIndividualMarkdownFiles(pages, outDir, siteConfig.url)
  await generateLLMFile(pages, path.join(outDir, 'llms-full.txt'), siteConfig.title, siteConfig.tagline, true)
  return files
}
