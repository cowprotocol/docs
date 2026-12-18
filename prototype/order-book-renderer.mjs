import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { LineCounter, parseDocument } from 'yaml'

const httpMethods = new Set(['get', 'post', 'put', 'delete', 'patch', 'head', 'options', 'trace'])
const code = (value) => '`' + value + '`'
const line = (value = '') => value.trim().replace(/\s+/g, ' ').split(/(\x60[^\x60]*\x60)/g).map((part, i) =>
  i % 2 ? part.replaceAll('|', '\\|') : part.replace(/[&<>{}|]/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '{': '&#123;', '}': '&#125;', '|': '&#124;',
  })[char]),
).join('')
const table = (headings, rows) => [
  '| ' + headings.join(' | ') + ' |',
  '| ' + headings.map(() => '---').join(' | ') + ' |',
  ...rows.map(cells => '| ' + cells.join(' | ') + ' |'),
].join('\n')

export function createOrderBookRenderer({
  chain, docId, revision, sourceUrl, snapshot, checksum, marker, titles, guides, footer,
  notes = () => [], responseDescription = () => undefined, explorer,
  responseIsArray = () => false, showRequestFields = false,
}) {
  const text = readFileSync(snapshot, 'utf8')
  if (createHash('sha256').update(text).digest('hex') !== checksum) {
    throw new Error(chain + ' Order Book OpenAPI snapshot does not match its pinned checksum')
  }

  const lineCounter = new LineCounter()
  const document = parseDocument(text, { lineCounter })
  if (document.errors.length) throw new AggregateError(document.errors, 'Invalid ' + chain + ' Order Book OpenAPI snapshot')
  const spec = document.toJS()

  const operations = Object.entries(spec.paths).flatMap(([path, pathItem]) =>
    Object.entries(pathItem)
      .filter(([method]) => httpMethods.has(method))
      .map(([method, operation]) => {
        const name = operation.operationId
        const slug = (method + '-' + path).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')
        const title = titles[name] ?? (operation.summary ?? operation.description ?? name).trim().split(/\.\s/)[0].replace(/ \[UNSTABLE\]$/, '').replace(/\.$/, '')
        return {
          id: docId + '/' + slug, title, method, path, operation,
          parameters: [...(pathItem.parameters ?? []), ...(operation.parameters ?? [])],
        }
      }),
  )

  for (const values of [operations.map(row => row.id), operations.map(row => row.operation.operationId)]) {
    if (values.some(value => !value) || new Set(values).size !== operations.length) {
      throw new Error(chain + ' Order Book operations must have unique IDs and docs routes')
    }
  }

  function pinnedLink(label, keys) {
    const node = document.getIn(keys, true)
    if (!node?.range) throw new Error('Unknown OpenAPI source node ' + keys.join('/'))
    const first = lineCounter.linePos(node.range[0]).line
    const last = lineCounter.linePos(node.range[1] - 1).line
    return '[' + label + '](' + sourceUrl + '#L' + first + '-L' + last + ')'
  }

  function schemaLabel(schema) {
    if (!schema) return 'Unspecified'
    if (schema.$ref) {
      const keys = schema.$ref.replace(/^#\//, '').split('/')
      return pinnedLink(code(keys.at(-1)), keys)
    }
    if (schema.type === 'array') return 'Array of ' + schemaLabel(schema.items)
    if (schema.allOf) return schema.allOf.map(schemaLabel).join(' and ')
    if (schema.oneOf) return schema.oneOf.map(schemaLabel).join(' or ')
    if (schema.type === 'object' && schema.properties) {
      const props = Object.entries(schema.properties).map(([name, prop]) => code(name) + ' ' + schemaLabel(prop))
      return 'Object with ' + props.join(', ')
    }
    return code(schema.format ? schema.type + ' (' + schema.format + ')' : schema.type ?? 'schema')
  }

  function parameterType(schema) {
    const details = []
    if (schema.minimum !== undefined) details.push('min ' + schema.minimum)
    if (schema.maximum !== undefined) details.push('max ' + schema.maximum)
    if (schema.default !== undefined) details.push('default ' + schema.default)
    return [schemaLabel(schema), ...details].join(' · ')
  }

  function mediaTypes(content, resultArray = false) {
    return Object.entries(content ?? {}).map(([media, { schema }]) => {
      if (!schema) return code(media)
      const label = schemaLabel(schema)
      return code(media) + ' · ' + (resultArray ? 'Array of (' + label + ')' : label)
    }).join('<br />') || 'Unspecified'
  }

  function renderOperation({ id, title, method, path, operation, parameters }) {
    const name = operation.operationId
    const endpoint = method.toUpperCase() + ' ' + path
    const sections = [
      '---\ntitle: ' + JSON.stringify(title) + '\ndescription: ' + JSON.stringify(endpoint + ' · ' + chain + ' Order Book at ' + revision.slice(0, 7)) + '\n---',
      '{/* ' + marker + '. */}',
      "<div style={{overflowWrap: 'anywhere'}}>",
      '**' + code(endpoint) + '**',
      'Operation ID ' + code(name) + ' · [' + chain + ' Order Book API](/' + docId + ') · ' + pinnedLink('Pinned operation', ['paths', path, method]) + (explorer ? ' · [Try it in Swagger](' + explorer(name) + ')' : ''),
    ]
    if (operation.deprecated) sections.push('**Deprecated.**')
    sections.push(...notes({ name, path, operation }))
    if (guides[name]) sections.push(guides[name])

    if (parameters.length) {
      sections.push('## Parameters', table(['Name', 'Location', 'Required', 'Type', 'Description'], parameters.map(p => [
        code(p.name), p.in, p.required ? 'Yes' : 'No', parameterType(p.schema), line(p.description) || '—',
      ])))
    }
    if (operation.requestBody) {
      const { content, required, description } = operation.requestBody
      const requirement = required ? 'Required.' : 'Optional.'
      const bodyDescription = [requirement, line(description)].filter(Boolean).join(' ')
      sections.push('## Request body', bodyDescription)
      if (showRequestFields) {
        for (const [media, { schema }] of Object.entries(content)) {
          const body = schema.$ref ? schema.$ref.slice(2).split('/').reduce((node, key) => node[key], spec) : schema
          const schemaLink = schema.$ref ? schemaLabel(schema)
            : pinnedLink('Request schema', ['paths', path, method, 'requestBody', 'content', media, 'schema'])
          sections.push(code(media) + ' · ' + schemaLink)
          if (body?.properties) {
            sections.push(table(['Field', 'Required', 'Type', 'Description'], Object.entries(body.properties).map(([field, prop]) => [
              code(field), body.required?.includes(field) ? 'Yes' : 'No', parameterType(prop) + (prop.nullable ? ' · nullable' : ''),
              line(prop.description) || '—',
            ])))
          }
        }
      } else {
        sections.push(mediaTypes(content))
      }
    }
    sections.push('## Responses', table(['Status', 'Response type', 'Meaning'], Object.entries(operation.responses).map(([status, response]) => [
      code(status), mediaTypes(response.content, responseIsArray(name, status)),
      responseDescription(name, status) ?? line(response.description),
    ])))
    sections.push(footer, '</div>')
    return { id, title, content: sections.join('\n\n') + '\n' }
  }

  return { operations, renderOperation }
}
