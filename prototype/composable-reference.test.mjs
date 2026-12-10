import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const page = readFileSync(new URL('../docs/cow-protocol/reference/contracts/periphery/composable_cow.md', import.meta.url), 'utf8')
const solidity = [...page.matchAll(/^```solidity\n([\s\S]*?)^```/gm)].map(match => match[1])

test('the displayed conditional-order verifier matches the pinned interface', () => {
  const declaration = solidity.find(code => code.startsWith('function verify('))
  const [, parameters] = declaration.match(/^function verify\(([\s\S]*)\) external view;\s*$/)
  assert.deepEqual(parameters.split(',').map(parameter => parameter.trim()), [
    'address owner', 'address sender', 'bytes32 _hash', 'bytes32 domainSeparator',
    'bytes32 ctx', 'bytes calldata staticInput', 'bytes calldata offchainInput', 'GPv2Order.Data calldata order',
  ])
})

test('the displayed proof schema parses and uses the same named fields as the contract tuple', () => {
  const [, json] = page.match(/^\*\*JSON schema for proofs\*\*[\s\S]*?^```json\n([\s\S]*?)^```/m)
  const schema = JSON.parse(json)
  const tuple = solidity.find(code => code.startsWith('struct ConditionalOrderParams {'))
  const fields = [...tuple.matchAll(/^\s+(?:IConditionalOrder|bytes32|bytes) (\w+);$/gm)].map(match => match[1])
  assert.deepEqual(fields, ['handler', 'salt', 'staticInput'])
  assert.deepEqual(schema.required, ['proof', 'params'])
  assert.deepEqual(schema.properties.params.required, fields)
  assert.deepEqual(Object.keys(schema.properties.params.properties), fields)
})
