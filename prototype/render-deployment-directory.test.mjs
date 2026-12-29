import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { renderDeploymentDirectory } from './render-deployment-directory.mjs'

const page = renderDeploymentDirectory()
const [checks, production, staging] = page.split('## Deployments\n')[1].split('\n## ')[0].split(/\n### (?:Production|Staging) .*\n/)

test('the published deployment directory matches the renderer', () => {
  const file = new URL('../docs/reference/networks-and-deployments.mdx', import.meta.url)
  assert.equal(readFileSync(file, 'utf8'), page)
})

test('both environments share the contract verification steps', () => {
  for (const getter of ['authenticator()', 'vaultRelayer()', 'cowSwapSettlement()', 'settlement()', 'SETTLEMENT()', 'AUTHENTICATOR()']) {
    assert.ok(checks.includes(getter), getter)
  }
  assert.match(checks, /flashloans#find-the-router-and-borrower-adapter/)
})

test('only production links the manifest and only staging warns about router authorization', () => {
  assert.match(production, /including Base .*Robinhood Chain/)
  assert.match(production, /flash-loan-router\/blob\/[a-f0-9]{40}\/networks\.json/)
  assert.doesNotMatch(production, /isSolver/)
  assert.match(staging, /Base .*Robinhood Chain/)
  assert.doesNotMatch(staging, /networks\.json/)
  assert.match(staging, /will revert while it remains unauthorized/)
  assert.match(staging, /isSolver\(address\).*both the router and the calling solver/)
})
