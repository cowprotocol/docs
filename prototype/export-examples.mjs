import {codeBindings, codeValue} from './search-index.mjs'
import {defaultFragment, explorerUrl} from '../src/components/contract-addresses/explorers.mjs'

function codeBlock(node, bindings) {
  const prop = name => node.attributes.find(attr => attr.name === name)?.value
  const language = prop('language') ?? ''
  const title = prop('title')
  const code = node.children.map(child => {
    if (child.type === 'text') return child.value
    const expression = child.data?.estree?.body[0]?.expression
    const value = expression && codeValue(expression, bindings)
    if (typeof value !== 'string') {
      throw new Error('Unresolved CodeBlock at line ' + node.position.start.line)
    }
    return value
  }).join('')

  // A snippet can itself contain a Markdown fence.
  const longest = (code.match(/`+/g) ?? []).reduce((max, run) => Math.max(max, run.length), 2)
  const fence = '`'.repeat(longest + 1)
  const label = title ? title + '\n\n' : ''
  return label + fence + language + '\n' + code + (code.endsWith('\n') ? '' : '\n') + fence
}

function literal(node) {
  if (node?.type !== 'Literal' || typeof node.value !== 'string') {
    throw new Error('Expected a string literal in explorerLinks')
  }
  return node.value
}

function explorerMarkdown(call) {
  const [chains, address, options] = call.arguments
  const names = chains?.type === 'ArrayExpression' ? chains.elements : [chains]
  const target = literal(address)
  let urlTrailing = defaultFragment
  let separator = ', '
  if (options) {
    if (options.type !== 'ObjectExpression') throw new Error('Expected literal explorerLinks options')
    for (const prop of options.properties) {
      const key = prop.key?.name ?? prop.key?.value
      if (prop.computed || !['urlTrailing', 'separator'].includes(key)) {
        throw new Error('Unsupported explorerLinks option')
      }
      if (key === 'urlTrailing') urlTrailing = literal(prop.value)
      else separator = literal(prop.value)
    }
  }
  return names.map(literal).map(chain =>
    '[' + chain + '](' + explorerUrl(chain, target, {urlTrailing}) + ')'
  ).join(separator)
}

export function exportExamples(tree, siteDir) {
  const edits = []
  const bindings = codeBindings(tree, siteDir)
  function visit(node) {
    let text
    if ((node.type === 'mdxJsxFlowElement' || node.type === 'mdxJsxTextElement') && node.name === 'CodeBlock') {
      text = codeBlock(node, bindings)
    } else if (node.type === 'mdxFlowExpression' || node.type === 'mdxTextExpression') {
      const call = node.data?.estree?.body[0]?.expression
      if (call?.type === 'CallExpression' && call.callee.name === 'explorerLinks') {
        text = explorerMarkdown(call)
      }
    }
    if (text !== undefined) {
      edits.push({start: node.position.start.offset, end: node.position.end.offset, text})
    } else {
      node.children?.forEach(visit)
    }
  }
  visit(tree)
  return edits
}
