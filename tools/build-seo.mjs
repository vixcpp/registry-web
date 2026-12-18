import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const pages = JSON.parse(await readFile(resolve('src/seo-pages.json'), 'utf8'))
const snapshot = JSON.parse(await readFile(resolve('seo/catalog-snapshot.json'), 'utf8'))
const dist = resolve('dist')
const template = await readFile(join(dist, 'index.html'), 'utf8')
const marker = /<!-- seo:start -->[\s\S]*?<!-- seo:end -->/
if (!marker.test(template)) throw new Error('Vite output is missing the SEO template markers')
if (!Array.isArray(snapshot.packages) || !Array.isArray(snapshot.publishers))
  throw new Error('Invalid SEO catalog snapshot')
const routes = new Map()
const xml = value => String(value).replace(/[<>&'"]/g, char => ({
  '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&#39;', '"': '&quot;',
})[char])
const absolute = path => new URL(path, pages.origin).href
const packageName = value => typeof value === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(value)
const versionName = value => typeof value === 'string' && /^[0-9A-Za-z][0-9A-Za-z.+_-]*$/.test(value)
function add(path, title, description, options = {}) {
  if (routes.has(path)) throw new Error(`Duplicate SEO route: ${path}`)
  routes.set(path, {
    path, title, description, canonical: options.canonical === false ? null : absolute(options.canonical || path),
    robots: options.robots || (options.indexable === false ? 'noindex, follow' : 'index, follow'),
    social: options.social !== false, sitemap: options.sitemap !== false && options.indexable !== false,
    schema: options.schema || null,
  })
}
const websiteSchema = {
  '@context': 'https://schema.org', '@type': 'WebSite',
  name: 'Vix.cpp Registry', url: absolute('/'),
  description: pages.home.description,
  publisher: { '@type': 'Organization', name: 'Vix.cpp', url: 'https://vixcpp.com/' },
}
add('/', pages.home.title, pages.home.description, { schema: websiteSchema })
add('/packages', pages.browse.title, pages.browse.description)
add('/docs', pages.docs.overview.title, pages.docs.overview.description)
add('/docs/overview', pages.docs.overview.title, pages.docs.overview.description,
  { canonical: '/docs', sitemap: false })
for (const [topic, page] of Object.entries(pages.docs)) {
  if (topic !== 'overview') add(`/docs/${topic}`, page.title, page.description)
}
add('/dashboard', 'Dashboard | Vix.cpp Registry', '',
  { indexable: false, canonical: false, social: false, robots: 'noindex, nofollow' })
add('/authorize', 'Authorize Publication | Vix.cpp Registry', '',
  { indexable: false, canonical: false, social: false, robots: 'noindex, nofollow' })
const knownPackages = new Set()
for (const item of snapshot.packages) {
  if (!packageName(item.publisher) || !packageName(item.name) || !Array.isArray(item.versions))
    throw new Error('Invalid package in SEO snapshot')
  const identity = `${item.publisher}/${item.name}`
  if (knownPackages.has(identity)) throw new Error(`Duplicate snapshot package: ${identity}`)
  knownPackages.add(identity)
  const base = `/${identity}`
  add(base, `${identity} | Vix.cpp Registry`,
    item.description || `Explore ${identity} on the official Vix.cpp Registry.`,
    { indexable: item.versions.some(version => version.state === 'published' || version.state === 'deprecated') })
  for (const version of item.versions) {
    if (!versionName(version.version) ||
        !['published', 'deprecated', 'yanked', 'revoked'].includes(version.state))
      throw new Error(`Invalid snapshot version: ${identity}`)
    const path = `${base}/versions/${encodeURIComponent(version.version)}`
    add(path, `${identity} ${version.version} | Vix.cpp Registry`,
      version.description || item.description ||
        `Explore ${identity} version ${version.version} on the official Vix.cpp Registry.`,
      { indexable: version.state === 'published' || version.state === 'deprecated' })
  }
}
for (const item of snapshot.publishers) {
  if (!packageName(item.name)) throw new Error('Invalid publisher in SEO snapshot')
  add(`/publishers/${item.name}`, `${item.name} | Vix.cpp Registry`,
    item.description || `Explore packages published by ${item.name} on the official Vix.cpp Registry.`)
}
function head(page) {
  const tags = [
    `<title>${xml(page.title)}</title>`,
    ...(page.description ? [`<meta name="description" content="${xml(page.description)}" />`] : []),
    `<meta name="robots" content="${page.robots}" />`,
    ...(page.canonical ? [`<link rel="canonical" href="${xml(page.canonical)}" />`] : []),
  ]
  if (page.social) tags.push(
    '<meta property="og:type" content="website" />',
    '<meta property="og:site_name" content="Vix.cpp Registry" />',
    `<meta property="og:title" content="${xml(page.title)}" />`,
    `<meta property="og:description" content="${xml(page.description)}" />`,
    `<meta property="og:url" content="${xml(page.canonical)}" />`,
    `<meta property="og:image" content="${xml(absolute(pages.image))}" />`,
    '<meta property="og:image:alt" content="Official Vix.cpp fox logo" />',
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${xml(page.title)}" />`,
    `<meta name="twitter:description" content="${xml(page.description)}" />`,
    `<meta name="twitter:image" content="${xml(absolute(pages.image))}" />`,
  )
  if (page.schema) tags.push(
    `<script type="application/ld+json" data-registry-schema>${JSON.stringify(page.schema).replace(/</g, '\\u003c')}</script>`,
  )
  return `<!-- seo:start -->\n    ${tags.join('\n    ')}\n    <!-- seo:end -->`
}
for (const page of routes.values()) {
  const target = page.path === '/' ? join(dist, 'index.html') : join(dist, page.path.slice(1), 'index.html')
  await mkdir(resolve(target, '..'), { recursive: true })
  await writeFile(target, template.replace(marker, head(page)))
}
const fallback = {
  title: 'Vix.cpp Registry', description: pages.home.description,
  canonical: null, robots: 'noindex, follow', social: false, schema: null,
}
await writeFile(join(dist, 'route-fallback.html'), template.replace(marker, head(fallback)))
const locations = [...routes.values()].filter(page => page.sitemap).map(page => page.canonical)
await writeFile(join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  locations.map(url => `  <url><loc>${xml(url)}</loc></url>`).join('\n') +
  '\n</urlset>\n')
console.log(`Generated ${routes.size} static SEO pages and ${locations.length} sitemap URLs`)
