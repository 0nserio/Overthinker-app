const inlinePattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g

function inline(text) {
  return text.split(inlinePattern).map((part, index) => {
    if (index % 2 === 0) return part
    if (part.startsWith('**')) return <strong key={index}>{part.slice(2, -2)}</strong>
    if (part.startsWith('*')) return <em key={index}>{part.slice(1, -1)}</em>
    if (part.startsWith('`')) return <code key={index}>{part.slice(1, -1)}</code>
    const [, title, url] = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
    try {
      const link = new URL(url)
      if (link.protocol === 'https:' || link.protocol === 'http:') {
        return <a key={index} href={link.href} target="_blank" rel="noreferrer">{title}</a>
      }
    } catch {
      // An incomplete URL stays visible as text while editing.
    }
    return part
  })
}

function parseLines(text) {
  const blocks = []
  let fenced = false
  for (const line of text.split(/\r?\n/)) {
    if (/^```/.test(line)) {
      fenced = !fenced
      if (fenced) blocks.push({ type: 'code', lines: [] })
      continue
    }
    const last = blocks.at(-1)
    if (fenced) {
      last.lines.push(line)
      continue
    }
    if (!line.trim()) {
      if (last) last.closed = true
      continue
    }
    const marker = line.match(/^(#{1,3}|[-*]|\d+\.|>)\s+(.+)$/)
    const type = !marker ? 'paragraph' : marker[1].startsWith('#') ? 'heading' :
      /^\d/.test(marker[1]) ? 'ordered' : marker[1] === '>' ? 'quote' : 'list'
    const body = marker ? marker[2] : line
    if (last?.type === type && !last.closed && type !== 'heading') last.lines.push(body)
    else blocks.push({ type, lines: [body] })
  }
  return blocks
}

export default function Markdown({ text }) {
  return (
    <div className="markdown">
      {parseLines(text).map(({ type, lines }, index) => {
        if (type === 'code') return <pre key={index}><code>{lines.join('\n')}</code></pre>
        if (type === 'heading') return <h3 key={index}>{inline(lines[0])}</h3>
        if (type === 'ordered' || type === 'list') {
          const List = type === 'ordered' ? 'ol' : 'ul'
          return <List key={index}>{lines.map((line, row) => <li key={row}>{inline(line)}</li>)}</List>
        }
        if (type === 'quote') return <blockquote key={index}>{inline(lines.join(' '))}</blockquote>
        return <p key={index}>{inline(lines.join('\n'))}</p>
      })}
    </div>
  )
}
