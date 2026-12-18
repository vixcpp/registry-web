import type { RouteLocationNormalized } from 'vue-router'
import pages from './seo-pages.json'

type SeoData = { title?: string; description?: string; indexable?: boolean }
type SeoState = { title: string; description: string; canonical: string | null; robots: string; social: boolean }
const docs = pages.docs as Record<string, { title: string; description: string }>
let currentRoute: RouteLocationNormalized | null = null
let resolved: { path: string; data: SeoData } | null = null

function text(value: string | undefined, fallback: string): string {
  return value?.replace(/\s+/g, ' ').trim().slice(0, 220) || fallback
}
function canonical(path: string): string {
  return new URL(path, pages.origin).href
}
function baseSeo(route: RouteLocationNormalized): SeoState {
  const identity = `${String(route.params.publisher || '')}/${String(route.params.package || '')}`
  switch (route.name) {
    case 'home':
      return { ...pages.home, canonical: canonical('/'), robots: 'index, follow', social: true }
    case 'browse':
      return { ...pages.browse, canonical: canonical('/packages'),
        robots: Object.keys(route.query).length ? 'noindex, follow' : 'index, follow', social: true }
    case 'package':
    case 'package-version':
      return { title: `${identity}${route.params.version ? ` ${String(route.params.version)}` : ''} | Vix.cpp Registry`,
        description: `Explore ${identity} on the official Vix.cpp Registry.`,
        canonical: canonical(route.path), robots: 'noindex, follow', social: true }
    case 'publisher': {
      const name = String(route.params.name || '')
      return { title: `${name} | Vix.cpp Registry`,
        description: `Explore packages published by ${name} on the official Vix.cpp Registry.`,
        canonical: canonical(route.path), robots: 'noindex, follow', social: true }
    }
    case 'docs': {
      const topic = String(route.params.topic || 'overview')
      const entry = docs[topic]
      return entry
        ? { ...entry, canonical: canonical(topic === 'overview' ? '/docs' : route.path),
          robots: 'index, follow', social: true }
        : { title: 'Documentation | Vix.cpp Registry', description: pages.home.description,
          canonical: null, robots: 'noindex, follow', social: false }
    }
    case 'dashboard':
      return { title: 'Dashboard | Vix.cpp Registry', description: '',
        canonical: null, robots: 'noindex, nofollow', social: false }
    case 'authorize':
      return { title: 'Authorize Publication | Vix.cpp Registry', description: '',
        canonical: null, robots: 'noindex, nofollow', social: false }
    default:
      return { title: 'Vix.cpp Registry', description: pages.home.description,
        canonical: null, robots: 'noindex, follow', social: false }
  }
}
function meta(key: string, value: string | null, property = false) {
  const attribute = property ? 'property' : 'name'
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`)
  if (value === null) { element?.remove(); return }
  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, key)
    document.head.append(element)
  }
  element.content = value
}
function render() {
  if (!currentRoute) return
  const state = baseSeo(currentRoute)
  if (resolved?.path === currentRoute.path) {
    state.title = text(resolved.data.title, state.title)
    state.description = text(resolved.data.description, state.description)
    if (resolved.data.indexable !== undefined)
      state.robots = resolved.data.indexable ? 'index, follow' : 'noindex, follow'
  }
  document.title = state.title
  meta('description', state.description || null)
  meta('robots', state.robots)
  const link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (state.canonical) {
    const canonicalLink = link || document.createElement('link')
    canonicalLink.rel = 'canonical'
    canonicalLink.href = state.canonical
    if (!link) document.head.append(canonicalLink)
  } else link?.remove()
  meta('og:type', state.social ? 'website' : null, true)
  meta('og:site_name', state.social ? 'Vix.cpp Registry' : null, true)
  meta('og:title', state.social ? state.title : null, true)
  meta('og:description', state.social ? state.description : null, true)
  meta('og:url', state.social ? state.canonical : null, true)
  meta('og:image', state.social ? canonical(pages.image) : null, true)
  meta('og:image:alt', state.social ? 'Official Vix.cpp fox logo' : null, true)
  meta('twitter:card', state.social ? 'summary_large_image' : null)
  meta('twitter:title', state.social ? state.title : null)
  meta('twitter:description', state.social ? state.description : null)
  meta('twitter:image', state.social ? canonical(pages.image) : null)
  let schema = document.head.querySelector<HTMLScriptElement>('script[data-registry-schema]')
  if (currentRoute.name === 'home') {
    if (!schema) {
      schema = document.createElement('script')
      schema.type = 'application/ld+json'
      schema.dataset.registrySchema = ''
      document.head.append(schema)
    }
    schema.textContent = JSON.stringify({
      '@context': 'https://schema.org', '@type': 'WebSite',
      name: 'Vix.cpp Registry', url: canonical('/'),
      description: pages.home.description,
      publisher: { '@type': 'Organization', name: 'Vix.cpp', url: 'https://vixcpp.com/' },
    })
  } else schema?.remove()
}
export function routeSeoChanged(route: RouteLocationNormalized) {
  if (currentRoute?.path !== route.path) resolved = null
  currentRoute = route
  render()
}
export function setRouteSeoData(path: string, data: SeoData) {
  if (currentRoute?.path !== path) return
  resolved = { path, data }
  render()
}
