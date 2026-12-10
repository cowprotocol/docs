// Annotate Markdown tables while the header and cell contents are available together.
// The same table is used for SSR, hydration, desktop, and the narrow-screen layout.
function headerText(node) {
  return node.type === 'text' ? node.value : (node.children || []).map(headerText).join('')
}

function breakToken(token) {
  const hex = /^(0x)([\da-f]+)$/i.exec(token)
  if (hex && hex[2].length >= 32) {
    const chunks = hex[2].match(/.{1,8}/g)
    chunks[0] = hex[1] + chunks[0]
    return chunks
  }
  // Unpunctuated base58 public keys have no word boundary. Keep groups copyable.
  if (/^[1-9A-HJ-NP-Za-km-z]{32,}$/.test(token) && /\d/.test(token) && /[A-Z]/.test(token)) {
    return token.match(/.{1,8}/g)
  }
  return token.split(/(?<=[/.,(<_])(?=\S)|(?<=[a-z\d])(?=[A-Z])/)
}

function breakText(text) {
  const nodes = []
  let start = 0
  for (const match of text.value.matchAll(/\S{13,}/g)) {
    const parts = breakToken(match[0])
    if (parts.length === 1) continue
    nodes.push({type: 'text', value: text.value.slice(start, match.index) + parts[0]})
    for (const part of parts.slice(1)) {
      nodes.push({type: 'element', tagName: 'wbr', properties: {}, children: []}, {type: 'text', value: part})
    }
    start = match.index + match[0].length
  }
  if (!nodes.length) return [text]
  if (start < text.value.length) nodes.push({type: 'text', value: text.value.slice(start)})
  return nodes
}

function wrapCellCode(node) {
  if (!node.children || node.tagName === 'pre') return
  if (node.tagName === 'code' || node.tagName === 'a') {
    node.children = node.children.flatMap(child => child.type === 'text' ? breakText(child) : [child])
    // Docusaurus treats code with element children as a fenced block.
    if (node.tagName === 'code' && node.children.some(child => child.tagName === 'wbr')) {
      node.tagName = 'cow-table-code'
    }
  }
  node.children.forEach(wrapCellCode)
}

function annotateTable(table) {
  const head = table.children.find(node => node.tagName === 'thead')
  const body = table.children.find(node => node.tagName === 'tbody')
  const headerRow = head?.children.find(node => node.tagName === 'tr')
  const headers = headerRow?.children.filter(node => node.tagName === 'th') || []
  const labels = headers.map(cell => headerText(cell).trim())
  // Image-only tables and small ledgers with an unnamed column keep native layout.
  if (!body || !labels.length || labels.some(label => !label)) return
  table.properties.className = [...(table.properties.className || []), 'cow-labeled-table']
  table.properties.role = 'table'
  head.properties.role = body.properties.role = 'rowgroup'
  headerRow.properties.role = 'row'
  for (const th of headers) Object.assign(th.properties, {scope: 'col', role: 'columnheader'})
  for (const row of body.children.filter(node => node.tagName === 'tr')) {
    row.properties.role = 'row'
    row.children.filter(node => node.tagName === 'td').forEach((cell, index) => {
      Object.assign(cell.properties, {role: 'cell', 'data-label': labels[index]})
      wrapCellCode(cell)
    })
  }
}

module.exports = function rehypeTables() {
  function visit(node) {
    if (node.tagName === 'table') annotateTable(node)
    else node.children?.forEach(visit)
  }
  return visit
}
