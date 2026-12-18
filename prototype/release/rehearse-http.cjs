// Run with Node 24 and the Widget fixture's pinned Playwright installation.
const assert = require('node:assert/strict')
const {once} = require('node:events')
const {readFile} = require('node:fs/promises')
const http = require('node:http')
const path = require('node:path')
const {chromium} = require('playwright')

const root = path.resolve(__dirname, '../..')
const query = '?via=docs%20review&tag=one&tag=two&empty='
const readJson = async file => JSON.parse(await readFile(file, 'utf8'))

function htmlFile(build, source) {
  if (source === '/') return path.join(build, 'index.html')
  const filename = source.endsWith('.html') ? source : source + '.html'
  return path.join(build, filename)
}

async function main() {
  const [reportFile, build = path.join(root, 'build')] = process.argv.slice(2)
  assert.ok(reportFile, 'Pass the JSON report produced by audit-routes.py')
  const report = await readJson(reportFile)
  assert.equal(report.counts.missingBookmarks + report.counts.otherErrors, 0)
  const plan = await readJson(path.join(__dirname, 'route-plan.json'))
  const historical = (await readJson(path.join(root, 'vercel.json'))).redirects
  const legacy = new Map(historical.map(row => [row.source, row]))
  const owners = new Map()
  for (const page of report.pages.filter(page => page.rendered && !Object.hasOwn(plan.consolidations, page.source))) {
    const canonical = plan.moves[page.source] ?? page.source
    assert.equal(owners.has(canonical), false, canonical)
    owners.set(canonical, htmlFile(build, page.source))
  }
  assert.equal(owners.size, report.counts.finalPages)

  // Match either spelling of old URLs; canonical pages use the slashless spelling.
  // This HTTP responder is independent of the Python graph resolver.
  const rules = report.candidateRedirects.map(row => ({...row, matcher: new URLPattern({pathname: row.source.replace(/\/$/, '') || '/'})}))
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://127.0.0.1')
      const pathname = url.pathname.replace(/\/$/, '') || '/'
      const rule = rules.find(row => row.matcher.test({pathname}))
      if (rule) {
        const target = new URL(rule.destination, url)
        assert.equal(target.origin, url.origin)
        assert.equal(target.search, '')
        target.search = url.search
        res.writeHead(rule.statusCode ?? (rule.permanent === false ? 307 : 308), {
          Location: target.pathname + target.search + target.hash,
          'Cache-Control': 'no-store',
        }).end()
      } else if (owners.has(pathname) && pathname !== url.pathname) {
        res.writeHead(308, {Location: pathname + url.search}).end()
      } else if (owners.has(url.pathname)) {
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Security-Policy': "default-src 'none'",
        }).end(await readFile(owners.get(url.pathname)))
      } else {
        res.writeHead(404).end()
      }
    } catch (error) {
      res.destroy(error)
    }
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const origin = 'http://127.0.0.1:' + server.address().port
  let browser
  try {
    const statusCounts = {}
    for (const row of rules) {
      const source = row.source === '/mevblocker/(.+)' ? '/mevblocker/old/nested' : row.source
      const old = legacy.get(row.source)
      const expectedStatus = old ? (old.statusCode ?? (old.permanent === false ? 307 : 308)) : 301
      const [dest, section] = row.destination.split('#')
      const withoutSlash = source.replace(/\/$/, '')
      for (const pathVariant of [withoutSlash, withoutSlash + '/']) {
        for (const search of ['', query]) {
          const response = await fetch(origin + pathVariant + search, {redirect: 'manual'})
          assert.equal(response.status, expectedStatus, pathVariant)
          assert.equal(response.headers.get('location'), dest + search + (section ? '#' + section : ''), pathVariant)
        }
      }
      statusCounts[expectedStatus] = (statusCounts[expectedStatus] ?? 0) + 1
    }
    for (const [canonical, file] of owners) {
      if (canonical !== '/') {
        const slash = await fetch(origin + canonical + '/' + query, {redirect: 'manual'})
        assert.equal(slash.status, 308, canonical)
        assert.equal(slash.headers.get('location'), canonical + query, canonical)
      }
      const response = await fetch(origin + canonical, {redirect: 'manual'})
      assert.equal(response.status, 200, canonical)
      assert.ok(Buffer.from(await response.arrayBuffer()).equals(await readFile(file)), canonical)
    }
    assert.equal((await fetch(origin + '/never-a-docs-route')).status, 404)
    console.log(`${rules.length} rules, both slash forms with and without query: ${JSON.stringify(statusCounts)}; ${owners.size} final HTML bodies matched byte for byte`)

    browser = await chromium.launch({executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE})
    const context = await browser.newContext({javaScriptEnabled: false, serviceWorkers: 'block'})
    await context.route('**/*', route => {
      const request = route.request()
      return new URL(request.url()).origin === origin && request.resourceType() === 'document'
        ? route.continue() : route.abort()
    })
    const page = await context.newPage()
    const cases = [
      ['/pt-BR/#governance', '/', 'governance'],
      ['/cow-protocol/integrate#%EF%B8%8F-sdk-integration', '/build', '\uFE0F-sdk-integration'],
      ['/cow-protocol/integrate/api#1-get-a-quote', '/build/quickstart-api', '1-get-a-quote'],
      ['/cow-protocol/reference/sdks/app-data/#retrieve-and-verify-a-document', '/reference/order-model/app-data', 'retrieve-and-verify-a-document'],
      ['/category/apis#old-section', '/reference', 'look-up-an-api'],
      ['/solvers/in-depth-solver-specification/slippage-accounting', '/solvers/competition/accounting', 'slippage'],
      ['/category/tutorials/', '/tutorials', ''],
      ['/tutorials/#trade-and-inspect-an-order', '/tutorials', 'trade-and-inspect-an-order'],
      ['/cow-protocol/integrate/api/#streaming-quotes-evm', '/build/quickstart-api', 'streaming-quotes-evm'],
      ['/mevblocker/previous/document', '/mevblocker', ''],
    ]
    for (const [source, canonical, target] of cases) {
      const url = new URL(source, origin)
      url.search = query
      const response = await page.goto(url.href, {waitUntil: 'domcontentloaded'})
      assert.equal(response.status(), 200, source)
      const final = new URL(page.url())
      assert.equal(final.pathname, canonical, source)
      assert.equal(final.search, query, source)
      assert.equal(decodeURIComponent(final.hash.slice(1)), target, source)
      if (target) assert.equal(await page.locator(':target').getAttribute('id', {timeout: 3000}), target, source)
    }
    console.log(`${cases.length} Chromium navigations passed, including inherited and replaced fragments`)
  } finally {
    await browser?.close()
    server.closeAllConnections()
    await new Promise(resolve => server.close(resolve))
  }
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
