/**
 * Converte Markdown simples em lexical, no MESMO formato que o editor do CMS grava
 * (app/(cms)/admin/content-utils.ts) e que lib/lexical.ts renderiza no site.
 *
 * Aceita: ## e ### (subtítulos), parágrafos, listas com "-" ou "1.", citação com ">",
 * **negrito**, *itálico* e [texto](link). HTML não é interpretado: sai como texto.
 */

type Node = Record<string, unknown>

const BOLD = 1
const ITALIC = 2

const text = (value: string, format: number): Node => ({
  type: 'text', text: value, format, detail: 0, mode: 'normal', style: '', version: 1,
})

const block = (type: string, children: Node[], extra: Node = {}): Node => ({
  type, children, direction: 'ltr', format: '', indent: 0, version: 1, ...extra,
})

/** Aceita só http(s) ou caminho interno (/categoria/slug). O site imprime a URL sem escapar. */
export function safeLink(raw: string): string | null {
  const url = raw.trim()
  if (/^\/[a-z0-9\-/]*$/i.test(url) && !url.startsWith('//')) return url
  return cleanUrl(url)
}

/** Valida uma URL externa e remove parâmetros de rastreio (ex.: utm_source=chatgpt.com). */
export function cleanUrl(raw: unknown): string | null {
  if (typeof raw !== 'string' || /\s/.test(raw.trim())) return null
  try {
    const url = new URL(raw.trim())
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    for (const key of [...url.searchParams.keys()]) if (/^utm_/i.test(key)) url.searchParams.delete(key)
    return url.href.replace(/"/g, '%22').replace(/'/g, '%27')
  } catch {
    return null
  }
}

function inline(source: string, format = 0): Node[] {
  const out: Node[] = []
  const pattern = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*(.+?)\*\*|\*([^*\s](?:[^*]*[^*\s])?)\*/g
  let last = 0
  for (const match of source.matchAll(pattern)) {
    if (match.index! > last) out.push(text(source.slice(last, match.index), format))
    if (match[1] !== undefined) {
      const url = safeLink(match[2])
      const children = inline(match[1], format)
      if (url) out.push(block('link', children, { fields: { url, newTab: !url.startsWith('/'), linkType: 'custom' } }))
      else out.push(...children)
    } else if (match[3] !== undefined) {
      out.push(...inline(match[3], format | BOLD))
    } else {
      out.push(...inline(match[4], format | ITALIC))
    }
    last = match.index! + match[0].length
  }
  if (last < source.length) out.push(text(source.slice(last), format))
  return out
}

export function markdownToLexical(markdown: string) {
  const children: Node[] = []
  let paragraph: string[] = []
  let quote: string[] = []
  let list: { ordered: boolean; items: Node[] } | null = null

  const flush = () => {
    if (paragraph.length) children.push(block('paragraph', inline(paragraph.join(' '))))
    if (quote.length) children.push(block('quote', inline(quote.join(' '))))
    if (list) {
      children.push(block('list', list.items, {
        listType: list.ordered ? 'number' : 'bullet', tag: list.ordered ? 'ol' : 'ul', start: 1,
      }))
    }
    paragraph = []
    quote = []
    list = null
  }

  for (const raw of markdown.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim()
    const heading = line.match(/^(#{1,6})\s+(.+)$/)
    const item = line.match(/^(?:[-*]|(\d+)[.)])\s+(.+)$/)
    const quoted = line.match(/^>\s?(.*)$/)

    if (!line) {
      flush()
    } else if (heading) {
      flush()
      // O H1 da página é o título da notícia; no corpo só existem H2 e H3.
      children.push(block('heading', inline(heading[2]), { tag: heading[1].length <= 2 ? 'h2' : 'h3' }))
    } else if (item) {
      const ordered = item[1] !== undefined
      if (!list || list.ordered !== ordered) {
        flush()
        list = { ordered, items: [] }
      }
      list.items.push(block('listitem', inline(item[2]), { value: list.items.length + 1 }))
    } else if (quoted) {
      if (!quote.length) flush()
      quote.push(quoted[1])
    } else {
      if (list || quote.length) flush()
      paragraph.push(line)
    }
  }
  flush()

  return { root: { children, direction: 'ltr', format: '', indent: 0, type: 'root', version: 1 } }
}
