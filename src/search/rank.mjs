function normalize(value) {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

const articles = new Set(['a', 'an', 'the'])

export function searchDocuments(index, query, limit) {
  const literal = query.trim().slice(0, 200).toLowerCase()
  const words = normalize(literal).split(' ').filter(word => word && !articles.has(word))
  if (!words.length) return []
  const phrase = words.join(' ')
  const terms = [...new Set(words)]
  const identifier = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)+$/.test(literal)
  const hits = []
  for (const doc of index) {
    const title = normalize(doc.title)
    const area = normalize(doc.area)
    let best
    for (const section of doc.sections) {
      const heading = normalize(section.heading)
      const content = normalize(section.text)
      let score = 0
      for (const term of terms) {
        const weight = title.includes(term) ? 12 : heading.includes(term) ? 8 : area.includes(term) ? 6 : content.includes(term) ? 1 : 0
        if (!weight) { score = 0; break }
        score += weight
      }
      if (!score) continue
      if (title === phrase) score += 30
      if (title.includes(phrase)) score += 8
      if (heading.includes(phrase)) score += 10
      if (content.includes(phrase)) score += 2
      const hasIdentifier = identifier && section.text.toLowerCase().includes(literal)
      if (identifier && !hasIdentifier && !doc.title.toLowerCase().includes(literal) &&
          !section.heading.toLowerCase().includes(literal)) continue
      if (!section.id && terms.every(term => title.includes(term) || area.includes(term))) score += 15
      if (!best || score > best.score) {
        const text = section.text
        const lower = text.toLowerCase()
        const first = hasIdentifier ? literal : terms.find(term => !title.includes(term) && !area.includes(term) && lower.includes(term)) ?? terms[0]
        const start = Math.max(0, lower.indexOf(first) - 35)
        const preview = text.slice(start, start + 170)
        best = {
          score, area: doc.area, sectionPath: doc.sectionPath ?? doc.area,
          title: doc.title, heading: section.heading,
          href: doc.url + (section.id ? '#' + encodeURIComponent(section.id) : ''),
          snippet: (start ? '…' : '') + preview + (start + preview.length < text.length ? '…' : ''),
        }
      }
    }
    if (best) hits.push(best)
  }
  return hits.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).slice(0, limit)
}
