const fs = require('node:fs/promises')
const path = require('node:path')

module.exports = function documentExports({siteConfig}) {
  let documents = []
  return {
    name: 'document-exports',
    async allContentLoaded({allContent, actions}) {
      documents = allContent['docusaurus-plugin-content-docs'].default.loadedVersions
        .flatMap(version => version.docs)
        .filter(doc => !doc.draft && !doc.unlisted && !doc.id.startsWith('mevblocker/'))
        .sort((a, b) => a.permalink.localeCompare(b.permalink))

      // Webpack emits the source that produced this page in both development and release builds.
      const entries = documents.map(doc => {
        const request = '!!file-loader?name=assets/markdown/[contenthash].txt!' + doc.source
        return JSON.stringify(doc.id) + ': require(' + JSON.stringify(request) + ').default'
      })
      await actions.createData('sources.js', 'export default {\n' + entries.join(',\n') + '\n}')
    },
    async postBuild({outDir}) {
      const links = documents.map(doc => {
        const title = doc.title.replace(/([\\\[\]])/g, '\\$1')
        const route = (doc.permalink.replace(/\/$/, '') || '/index') + '.md'
        const description = doc.description ? ' — ' + doc.description.replace(/\s+/g, ' ').trim() : ''
        return '- [' + title + '](' + route + ')' + description
      })
      await fs.writeFile(path.join(outDir, 'llms.txt'), [
        '# ' + siteConfig.title, '', '> ' + siteConfig.tagline, '',
        '## Documentation', '', ...links, '',
      ].join('\n'))
    },
  }
}
