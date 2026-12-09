const path = require('node:path')
const fs = require('node:fs/promises')

module.exports = function localSearch({siteDir, baseUrl}, {providerOrigin} = {}) {
  // Keep the historical descriptor for the documented local review server.
  // A static XML template needs an absolute URL. Advertise only a build whose
  // host is known, e.g. DOCS_SEARCH_ORIGIN=http://127.0.0.1:3241 npm run build.
  const origin = new URL(providerOrigin ?? 'http://127.0.0.1:3241')
  if (!['http:', 'https:'].includes(origin.protocol) || origin.username || origin.password ||
      origin.pathname !== '/' || origin.search || origin.hash) {
    throw new Error('DOCS_SEARCH_ORIGIN must be an HTTP(S) origin without credentials, a path, query or fragment.')
  }
  const searchUrl = new URL(baseUrl + 'search', origin).href.replaceAll('&', '&amp;')

  return {
    name: 'local-docs-search',
    injectHtmlTags() {
      // The descriptor is emitted alongside the static build, not by the dev server.
      if (!providerOrigin || process.env.NODE_ENV === 'development') return {}
      return {headTags: [{tagName: 'link', attributes: {
        rel: 'search', type: 'application/opensearchdescription+xml', title: 'CoW Docs', href: baseUrl + 'opensearch.xml',
      }}]}
    },
    async postBuild({outDir}) {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<OpenSearchDescription xmlns="http://a9.com/-/spec/opensearch/1.1/">
  <ShortName>CoW Docs</ShortName>
  <Description>Search CoW Protocol documentation</Description>
  <InputEncoding>UTF-8</InputEncoding>
  <Url type="text/html" template="${searchUrl}?q={searchTerms}"/>
</OpenSearchDescription>`
      await fs.writeFile(path.join(outDir, 'opensearch.xml'), xml)
    },
    async allContentLoaded({allContent, actions}) {
      const {indexDocument} = await import('./search-index.mjs')
      const {pages, tabLabels} = JSON.parse(await fs.readFile(path.join(siteDir, 'src/prototype/map.json'), 'utf8'))
      const docs = allContent['docusaurus-plugin-content-docs'].default.loadedVersions.flatMap(version => version.docs)
      const currentDocs = docs.filter(doc => !doc.unlisted && !doc.draft && !['merged', 'removed'].includes(pages[doc.id]?.kind))
      const index = await Promise.all(currentDocs.map(async doc => {
        const source = await fs.readFile(path.join(siteDir, doc.source.slice('@site/'.length)), 'utf8')
        const {tab, trail = []} = pages[doc.id] ?? {}
        const area = tab === 'build' ? 'Build · EVM' : tabLabels[tab] ?? 'Documentation'
        // The generated trail starts with the tab and ends with the page label.
        const group = trail.length > 2 ? trail[1] : undefined
        const sectionPath = group ? area + ' › ' + group : area
        return {...indexDocument(doc, source, area, siteDir), sectionPath}
      }))
      await actions.createData('index.json', JSON.stringify(index.sort((a, b) => a.url.localeCompare(b.url))))
    },
  }
}
