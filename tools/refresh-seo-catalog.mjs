import { mkdir, rename, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const apiOrigin = (process.env.VIX_SEO_API_ORIGIN || 'https://api.registry.vixcpp.com').replace(/\/$/, '')
const endpoint = new URL(apiOrigin)
if (endpoint.protocol !== 'https:') throw new Error('SEO catalog refresh requires an HTTPS API origin')

async function get(path) {
  const response = await fetch(apiOrigin + path, { signal: AbortSignal.timeout(15000) })
  if (!response.ok) throw new Error(`Catalog request failed (${response.status}): ${path}`)
  return response.json()
}
function name(value) {
  return typeof value === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(value)
}

const summaries = []
let total = null
let number = 1
do {
  const result = await get(`/api/v1/catalog?page=${number}`)
  if (!Number.isInteger(result.total) || result.total < 0 ||
      !Number.isInteger(result.page_size) || result.page_size < 1 ||
      result.page !== number || !Array.isArray(result.packages) ||
      (total !== null && result.total !== total))
    throw new Error('Invalid or changing catalog pagination')
  total = result.total
  if (result.packages.length === 0 && summaries.length < total)
    throw new Error('Catalog ended before its reported total')
  summaries.push(...result.packages)
  if (summaries.length > total) throw new Error('Catalog exceeded its reported total')
  number++
} while (summaries.length < total)

const seen = new Set()
const packages = []
for (const summary of summaries) {
  if (!name(summary.publisher) || !name(summary.name) ||
      summary.identity !== `${summary.publisher}/${summary.name}` ||
      seen.has(summary.identity)) throw new Error('Invalid or duplicate package identity')
  seen.add(summary.identity)
  const result = await get(`/api/v1/catalog/${summary.publisher}/${summary.name}`)
  if (result.identity !== summary.identity || !Array.isArray(result.versions))
    throw new Error(`Invalid package details: ${summary.identity}`)
  packages.push({
    publisher: summary.publisher,
    name: summary.name,
    description: typeof result.description === 'string' ? result.description : null,
    versions: result.versions.map(version => {
      if (typeof version.version !== 'string' ||
          !['published', 'deprecated', 'yanked', 'revoked'].includes(version.state))
        throw new Error(`Invalid version in ${summary.identity}`)
      return {
        version: version.version,
        state: version.state,
        description: typeof version.description === 'string' ? version.description : null,
      }
    }),
  })
}
const publishers = []
for (const publisher of [...new Set(packages.map(item => item.publisher))].sort()) {
  const result = await get(`/api/v1/catalog/publishers/${publisher}`)
  if (result.name !== publisher) throw new Error(`Invalid publisher profile: ${publisher}`)
  publishers.push({ name: publisher, description: typeof result.description === 'string' ? result.description : null })
}
packages.sort((a, b) => a.publisher.localeCompare(b.publisher) || a.name.localeCompare(b.name))
const output = resolve('seo/catalog-snapshot.json')
await mkdir(resolve('seo'), { recursive: true })
await writeFile(output + '.tmp', JSON.stringify({ source: apiOrigin, packages, publishers }, null, 2) + '\n')
await rename(output + '.tmp', output)
console.log(`Refreshed SEO snapshot: ${packages.length} packages and ${publishers.length} publishers`)
