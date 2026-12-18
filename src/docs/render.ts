import { Marked, Renderer } from 'marked'
import DOMPurify from 'dompurify'

export type DocHeading = { id: string; label: string; depth: number }
export type RenderedDoc = { html: string; headings: DocHeading[]; code: string[] }
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char] || char)
export function headingId(text: string) {
  return text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'section'
}
function highlight(source: string, language: string) {
  if (!['cpp', 'toml', 'bash', 'yaml', 'json'].includes(language)) return escapeHtml(source)
  const token = language === 'cpp'
    ? /\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:namespace|int|return|include|void|class|struct|const|auto|static|public|private)\b|\b\d+\b/g
    : /#[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:true|false|format|source|registry|publisher|name|version|target|kind)\b|\b\d+(?:\.\d+)*\b/g
  let result = '', last = 0
  for (const match of source.matchAll(token)) {
    const index = match.index || 0
    result += escapeHtml(source.slice(last, index))
    const value = match[0]
    const kind = value.startsWith('//') || value.startsWith('#') ? 'comment'
      : value.startsWith('"') || value.startsWith("'") ? 'string'
      : /^\d/.test(value) ? 'number' : 'keyword'
    result += `<span class="syntax-${kind}">${escapeHtml(value)}</span>`
    last = index + value.length
  }
  return result + escapeHtml(source.slice(last))
}
export function renderDoc(source: string): RenderedDoc {
  const headings: DocHeading[] = [], code: string[] = [], used = new Map<string, number>()
  const renderer = new Renderer()
  renderer.heading = function ({ tokens, depth }) {
    const inline = this.parser.parseInline(tokens)
    const plain = document.createElement('span')
    plain.innerHTML = DOMPurify.sanitize(inline)
    const label = plain.textContent?.trim() || 'Section'
    const base = headingId(label), count = used.get(base) || 0
    used.set(base, count + 1)
    const id = `${base}${count ? `-${count + 1}` : ''}`
    headings.push({ id, label, depth })
    return `<h${depth} id="${id}">${inline}<a class="doc-heading-link" href="#${id}" aria-label="Link to ${escapeHtml(label)}">#</a></h${depth}>`
  }
  renderer.code = function ({ text, lang }) {
    const parts = /^(cpp|toml|bash|terminal|yaml|json|text)(?:\s+title="([^"]+)")?$/.exec(lang || '')
    const language = parts?.[1] || 'text', title = parts?.[2] ||
      ({ cpp: 'C++', toml: 'TOML', bash: 'Bash', terminal: 'Terminal', yaml: 'YAML', json: 'JSON', text: 'Text' }[language] || 'Text')
    const index = code.push(text) - 1
    return `<div class="doc-code ${language === 'terminal' ? 'doc-terminal' : ''}"><div class="doc-code-header"><span>${escapeHtml(title)}</span><button type="button" data-copy-index="${index}" aria-live="polite" aria-label="Copy ${escapeHtml(title)} code">Copy</button></div><pre tabindex="0"><code class="language-${language}">${highlight(text, language)}</code></pre></div>`
  }
  const parser = new Marked({ renderer, gfm: true })
  const html = DOMPurify.sanitize(parser.parse(source, { async: false }) as string, {
    USE_PROFILES: { html: true },
    ADD_ATTR: ['data-copy-index', 'tabindex', 'aria-label', 'aria-live'],
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form'],
  })
  const container = document.createElement('div')
  container.innerHTML = html
  for (const table of container.querySelectorAll('table')) {
    const wrap = document.createElement('div')
    wrap.className = 'docs-table-scroll'
    wrap.tabIndex = 0
    wrap.setAttribute('role', 'region')
    wrap.setAttribute('aria-label', 'Scrollable documentation table')
    table.parentNode?.insertBefore(wrap, table)
    wrap.append(table)
  }
  for (const link of container.querySelectorAll('a')) {
    const href = link.getAttribute('href') || ''
    if (href.startsWith('https://vixcpp.com/') || href.startsWith('https://registry.vixcpp.com/')) {
      link.rel = 'noopener noreferrer'
    } else if (/^https?:\/\//.test(href)) {
      link.target = '_blank'; link.rel = 'noopener noreferrer'
    } else if (!href.startsWith('/docs') && !href.startsWith('/packages') && href !== '/dashboard' &&
      !/^\/[a-z0-9-]+\/[a-z0-9-]+(?:\/.*)?$/.test(href) && !href.startsWith('#')) {
      link.replaceWith(document.createTextNode(link.textContent || href))
    }
  }
  return { html: container.innerHTML, headings, code }
}
