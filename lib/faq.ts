type Node = { type?: string; tag?: string; text?: string; children?: Node[] }

const plain = (node: Node): string =>
  node.type === 'linebreak' ? ' ' : (node.text || '') + (node.children || []).map(plain).join(node.type === 'list' ? ' ' : '')

/**
 * Perguntas e respostas visíveis na notícia: o que vem depois do subtítulo "Perguntas frequentes",
 * com cada pergunta em H3. Alimenta o FAQPage, que só pode repetir o que o leitor vê.
 */
export function extractFaq(post: any): { question: string; answer: string }[] {
  const contents = Array.isArray(post?.sections) && post.sections.length
    ? post.sections.map((s: any) => s?.content)
    : [post?.content, post?.contentMeio, post?.contentFinal]
  const nodes: Node[] = contents.flatMap((c: any) => c?.root?.children || [])

  const faq: { question: string; answer: string }[] = []
  let inside = false
  for (const node of nodes) {
    const text = plain(node).replace(/\s+/g, ' ').trim()
    if (!text) continue
    if (node.type === 'heading') {
      if (node.tag === 'h3') {
        if (inside) faq.push({ question: text, answer: '' })
      } else {
        inside = /^(perguntas frequentes|d[uú]vidas frequentes)/i.test(text)
      }
    } else if (inside && faq.length) {
      const last = faq[faq.length - 1]
      last.answer = `${last.answer} ${text}`.trim()
    }
  }
  return faq.filter((f) => f.answer)
}
