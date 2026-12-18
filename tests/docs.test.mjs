import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { Lexer } from 'marked'

const root = resolve('src/docs')
const chapters = JSON.parse(readFileSync(resolve(root, 'navigation.json'), 'utf8'))
const seo = JSON.parse(readFileSync('src/seo-pages.json', 'utf8')).docs
const entries = chapters.flatMap(chapter => chapter.pages)
const slugs = entries.map(([slug]) => slug)
const fileSlugs = readdirSync(resolve(root, 'pages')).filter(file => file.endsWith('.md')).map(file => file.slice(0, -3))
const slugify = text => text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'section'
const headings = new Map()

function walk(tokens, visit) {
  for (const token of tokens) {
    visit(token)
    if ('tokens' in token && Array.isArray(token.tokens)) walk(token.tokens, visit)
    if ('items' in token) for (const item of token.items) walk(item.tokens || [], visit)
  }
}

test('documentation navigation, sources and SEO metadata agree', () => {
  assert.equal(new Set(slugs).size, slugs.length)
  assert.deepEqual([...fileSlugs].sort(), [...slugs].sort())
  assert.deepEqual(Object.keys(seo).sort(), [...slugs].sort())
  for (const [slug, title, summary] of entries) {
    assert.deepEqual(seo[slug], { title: `${title} | Vix.cpp Registry Documentation`, description: summary })
    const source = readFileSync(resolve(root, 'pages', `${slug}.md`), 'utf8')
    assert(!source.includes('—'), `${slug}: em dash`)
    const tokens = Lexer.lex(source)
    assert.equal(tokens.filter(token => token.type === 'heading' && token.depth === 1).length, 1, `${slug}: one H1`)
    const ids = new Set(), counts = new Map()
    walk(tokens, token => {
      if (token.type === 'heading') {
        const base = slugify(token.text.replace(/<[^>]+>/g, ''))
        const count = counts.get(base) || 0
        counts.set(base, count + 1)
        ids.add(`${base}${count ? `-${count + 1}` : ''}`)
      }
      if (token.type === 'code') {
        assert.match(token.lang || '', /^(cpp|toml|bash|terminal|yaml|json|text)(?:\s+title="[^"]+")?$/, `${slug}: code language`)
      }
    })
    headings.set(slug, ids)
  }
})

test('documentation internal links and heading anchors resolve', () => {
  for (const slug of slugs) {
    const source = readFileSync(resolve(root, 'pages', `${slug}.md`), 'utf8')
    walk(Lexer.lex(source), token => {
      if (token.type !== 'link') return
      const href = token.href
      if (href.startsWith('https://')) return
      if (href.startsWith('#')) {
        assert(headings.get(slug)?.has(href.slice(1)), `${slug}: ${href}`)
        return
      }
      if (href.startsWith('/docs')) {
        const [path, fragment] = href.split('#')
        const target = path === '/docs' ? 'overview' : path.slice('/docs/'.length)
        assert(slugs.includes(target), `${slug}: ${href}`)
        if (fragment) assert(headings.get(target)?.has(fragment), `${slug}: ${href}`)
      } else assert(href === '/packages' || href === '/dashboard' || /^\/[a-z0-9-]+\/[a-z0-9-]+$/.test(href), `${slug}: unsupported ${href}`)
    })
  }
})
