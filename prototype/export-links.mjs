import path from 'node:path'
import {toString} from 'mdast-util-to-string'

const SCHEME = /^[a-z][a-z\d+.-]*:/i
const DOC_FILE = /\.mdx?$/i
const JSX = new Set(['mdxJsxFlowElement', 'mdxJsxTextElement'])
const COMPONENTS = new Set(['Hero', 'Cards', 'Card', 'TrackBanner', 'DocLink', 'Image'])

function splitUrl(url) {
  const match = /^([^?#]*)(\?[^#]*)?(#.*)?$/.exec(url)
  return {pathname: match[1], query: match[2] ?? '', hash: match[3] ?? ''}
}

function decode(value) {
  try {
    return decodeURI(value)
  } catch {
    return value
  }
}

// The site uses trailingSlash: false even when a README permalink ends in /.
function pagePath(doc) {
  return doc.permalink.replace(/\/$/, '') || '/'
}

// Returns the export URL for a link destination, or undefined to leave it unchanged.
export function resolveUrl(url, doc, documents) {
  if (!url || url.startsWith('//')) return undefined
  // A local anchor in llms-full.txt still belongs to the original page.
  if (url.startsWith('#')) return pagePath(doc) + url
  if (/^pathname:\/\/\//i.test(url)) return url.slice('pathname://'.length)
  if (SCHEME.test(url) || url.startsWith('/')) return undefined
  const {pathname, query, hash} = splitUrl(url)
  if (DOC_FILE.test(pathname)) {
    const file = decode(pathname)
    const source = file.startsWith('@site/')
      ? '@site/' + path.posix.normalize(file.slice('@site/'.length))
      : path.posix.join(path.posix.dirname(doc.source), file)
    const target = documents.find(candidate => candidate.source === source)
    return target ? pagePath(target) + query + hash : undefined
  }
  if (path.posix.extname(pathname)) return undefined
  const base = new URL(pagePath(doc), 'https://export.invalid')
  const resolved = new URL(url, base)
  return resolved.pathname + resolved.search + resolved.hash
}

// Reads a link destination starting at `from`: <...> or a run without whitespace and with
// balanced parentheses. Returns its [start, end) range.
function destinationAt(source, from) {
  let start = from
  while (start < source.length && /[ \t\r\n]/.test(source[start])) start++
  if (source[start] === '<') {
    const end = source.indexOf('>', start)
    return end === -1 ? undefined : [start, end + 1]
  }
  let depth = 0, end = start
  for (; end < source.length; end++) {
    const char = source[end]
    if (char === '\\') { end++; continue }
    if (/\s/.test(char)) break
    if (char === '(') depth++
    else if (char === ')') {
      if (depth === 0) break
      depth--
    }
  }
  return end > start ? [start, end] : undefined
}

function formatDestination(url) {
  return /[\s()<>]/.test(url) ? '<' + url.replace(/>/g, '%3E') + '>' : url
}

function destinationEdit(node, source, url) {
  const {start: {offset: nodeStart}, end: {offset: nodeEnd}} = node.position
  let opener
  if (node.type === 'link') {
    const textEnd = node.children.length ? node.children.at(-1).position.end.offset : nodeStart + 1
    opener = source.indexOf('](', textEnd)
    if (opener === -1 || opener >= nodeEnd) return undefined
    opener += 2
  } else {
    opener = source.indexOf(']:', nodeStart)
    if (opener === -1 || opener >= nodeEnd) return undefined
    opener += 2
  }
  const range = destinationAt(source, opener)
  if (!range || range[1] > nodeEnd) return undefined
  return {start: range[0], end: range[1], text: formatDestination(url)}
}

function attributes(node) {
  const values = {}
  for (const attribute of node.attributes ?? []) {
    if (attribute.type !== 'mdxJsxAttribute') continue
    values[attribute.name] = attribute.value ?? true
  }
  return values
}

function escapeText(text) {
  return String(text).replace(/\s+/g, ' ').trim().replace(/([\\[\]])/g, '\\$1')
}

function link(label, url) {
  return '[' + escapeText(label) + '](' + formatDestination(url) + ')'
}

function children(node, name) {
  return (node.children ?? []).filter(child => JSX.has(child.type) && child.name === name)
}

// Action elements written in Hero's `actions={...}` expression.
function heroActions(value) {
  const program = value?.data?.estree
  const found = []
  const walk = node => {
    if (!node || typeof node !== 'object') return
    if (node.type === 'JSXElement' && node.openingElement.name.name === 'Action') {
      const props = {}
      for (const attribute of node.openingElement.attributes) {
        if (attribute.type !== 'JSXAttribute') continue
        props[attribute.name.name] = attribute.value === null ? true : attribute.value.value
      }
      found.push(props)
    }
    for (const key of Object.keys(node)) {
      if (key !== 'loc' && key !== 'range' && key !== 'start' && key !== 'end') walk(node[key])
    }
  }
  walk(program)
  return found
}

// All replacement offsets refer to the unmodified string used to parse this tree.
export function exportLinks(tree, doc, documents, source) {
  if (typeof source !== 'string') throw new TypeError('exportLinks needs the parsed source string')
  const target = props => {
    if (typeof props.to === 'string') return props.to
    const page = documents.find(candidate => candidate.id === props.doc)
    return page && pagePath(page)
  }
  const card = props => {
    const url = target(props)
    if (!url || typeof props.title !== 'string') return undefined
    const desc = typeof props.desc === 'string' ? ' — ' + props.desc.replace(/\s+/g, ' ').trim() : ''
    return '- ' + link(props.title, url) + desc
  }
  const render = node => {
    const props = attributes(node)
    switch (node.name) {
      case 'Image': {
        // IdealImage imports images from static/ with a literal require().
        const call = props.img?.data?.estree?.body[0]?.expression
        if (call?.type !== 'CallExpression' || call.callee.name !== 'require') return
        const src = call.arguments[0]?.value
        if (typeof src === 'string' && src.startsWith('/')) return '!' + link(props.alt ?? '', src)
        return
      }
      case 'Card':
        return card(props)
      case 'Cards': {
        const items = children(node, 'Card').map(child => card(attributes(child)))
        return items.length && items.every(Boolean) ? items.join('\n') : undefined
      }
      case 'DocLink': {
        const url = target(props)
        return url ? link(toString(node), url) : undefined
      }
      case 'TrackBanner': {
        const url = target(props)
        if (!url) return undefined
        return '**' + escapeText(props.title) + '** ' + props.desc.replace(/\s+/g, ' ').trim() + ' ' + link(props.label, url)
      }
      case 'Hero': {
        const actions = heroActions(props.actions).map(action => {
          const url = target(action)
          return url ? link(action.label, url) : undefined
        })
        if (actions.some(action => !action)) return undefined
        const steps = node.children.flatMap(child => children(child, 'FlowStep'))
          .map((step, index) => {
            const {title, desc} = attributes(step)
            return (index + 1) + '. **' + escapeText(title) + '**' + (desc ? ' — ' + desc.replace(/\s+/g, ' ').trim() : '')
          })
        return ['## ' + props.title, props.lead, actions.join(' · '), steps.join('\n')]
          .filter(Boolean).join('\n\n')
      }
    }
  }

  const edits = []
  const walk = node => {
    if (JSX.has(node.type) && COMPONENTS.has(node.name)) {
      const text = render(node)
      if (text !== undefined) {
        edits.push({start: node.position.start.offset, end: node.position.end.offset, text})
        return
      }
    }
    if (node.type === 'link' || node.type === 'definition') {
      const url = resolveUrl(node.url, doc, documents)
      if (url !== undefined && url !== node.url) {
        const edit = destinationEdit(node, source, url)
        if (edit) edits.push(edit)
      }
    }
    for (const child of node.children ?? []) walk(child)
  }
  walk(tree)
  return edits
}
