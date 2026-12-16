import {readFileSync} from 'node:fs'
import path from 'node:path'
import {parse} from 'acorn'
import {createProcessor} from '@mdx-js/mdx'
import {createSlugger, escapeMarkdownHeadingIds, parseMarkdownHeadingId} from '@docusaurus/utils'
import {toString} from 'mdast-util-to-string'
import frontmatter from 'remark-frontmatter'
import gfm from 'remark-gfm'
import directive from 'remark-directive'
import math from 'remark-math'

const parsers = Object.fromEntries(['md', 'mdx'].map(format => [
  format, createProcessor({format, remarkPlugins: [frontmatter, gfm, directive, math]}),
]))

// Resolve the text expressions used in displayed CodeBlocks, without executing MDX.
export function codeValue(node, bindings) {
  if (node.type === 'Identifier') return bindings.get(node.name)
  if (node.type === 'Literal') return node.value
  if (node.type === 'TemplateLiteral' && !node.expressions.length) return node.quasis[0].value.cooked
  if (node.type === 'BinaryExpression' && node.operator === '+') {
    const left = codeValue(node.left, bindings)
    const right = codeValue(node.right, bindings)
    if (typeof left === 'string' && typeof right === 'string') return left + right
  }
  if (node.type === 'CallExpression' && node.callee.type === 'MemberExpression' && !node.callee.computed) {
    const value = codeValue(node.callee.object, bindings)
    const method = node.callee.property.name
    if (typeof value !== 'string' || !['slice', 'indexOf', 'trim'].includes(method)) return
    const args = node.arguments.map(arg => codeValue(arg, bindings))
    if (args.every(arg => typeof arg === 'string' || typeof arg === 'number')) return value[method](...args)
  }
}

export function codeBindings(tree, siteDir) {
  const bindings = new Map()
  const rawPrefix = '!!raw-loader!@site/static/code-examples/'
  for (const node of tree.children.filter(child => child.type === 'mdxjsEsm')) {
    for (const decl of node.data.estree.body.filter(statement => statement.type === 'ImportDeclaration')) {
      const from = decl.source.value
      if (from.startsWith(rawPrefix)) {
        const file = path.resolve(siteDir, 'static/code-examples', from.slice(rawPrefix.length))
        if (!file.startsWith(path.resolve(siteDir, 'static/code-examples') + path.sep)) throw new Error('Unexpected raw code path: ' + from)
        bindings.set(decl.specifiers[0].local.name, readFileSync(file, 'utf8'))
      }
      if (from === '@site/src/components/prototype/snippets') {
        const source = readFileSync(path.resolve(siteDir, 'src/components/prototype/snippets.ts'), 'utf8')
        const exports = parse(source, {sourceType: 'module', ecmaVersion: 'latest'}).body
        for (const item of exports.filter(item => item.type === 'ExportNamedDeclaration')) {
          for (const variable of item.declaration?.declarations ?? []) {
            const used = decl.specifiers.find(specifier => specifier.imported?.name === variable.id.name)
            if (used) bindings.set(used.local.name, codeValue(variable.init, bindings))
          }
        }
      }
    }
  }
  return bindings
}

export function parseDocument(doc, source) {
  const format = doc.frontMatter.format ?? (doc.source.endsWith('.mdx') ? 'mdx' : 'md')
  return parsers[format].parse(source)
}

export function indexDocument(doc, source, area, siteDir) {
  const tree = parseDocument(doc, escapeMarkdownHeadingIds(source))
  const bindings = siteDir ? codeBindings(tree, siteDir) : new Map()
  const slugger = createSlugger()
  const sections = [{heading: '', id: '', text: doc.description || ''}]
  function visit(node) {
    if (node.type === 'heading') {
      const {text, id} = parseMarkdownHeadingId(toString(node))
      const anchor = id ?? slugger.slug(text)
      if (node.depth > 1) sections.push({heading: text, id: anchor, text: ''})
      return
    }
    const section = sections[sections.length - 1]
    if (['text', 'inlineCode', 'code'].includes(node.type)) {
      section.text += ' ' + node.value
    } else if (node.type === 'mdxJsxFlowElement' || node.type === 'mdxJsxTextElement') {
      if (node.name === 'CodeBlock') {
        for (const child of node.children) {
          const expression = child.data?.estree?.body[0]?.expression
          if (!expression) continue
          const value = codeValue(expression, bindings)
          if (typeof value === 'string') section.text += ' ' + value
        }
      }
      // Landing cards and callouts render these literal props as reader-facing text.
      for (const attr of node.attributes) {
        if (['title', 'label', 'desc', 'lead'].includes(attr.name) && typeof attr.value === 'string') {
          section.text += ' ' + attr.value
        }
      }
    }
    node.children?.forEach(visit)
  }
  visit(tree)
  for (const section of sections) section.text = section.text.replace(/\s+/g, ' ').trim()
  return {url: doc.permalink, title: doc.title, area, sections}
}
