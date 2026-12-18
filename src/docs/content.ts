import navigation from './navigation.json'

export type DocPage = { slug: string; title: string; summary: string; chapter: string; source: string }
const sources = import.meta.glob<string>('./pages/*.md', { query: '?raw', import: 'default', eager: true })
export const chapters = navigation.map(group => ({
  title: group.chapter,
  pages: group.pages.map(([slug, title, summary]) => ({
    slug, title, summary, chapter: group.chapter,
    source: sources[`./pages/${slug}.md`] || '',
  })),
}))
export const pages: DocPage[] = chapters.flatMap(group => group.pages)
export const pageFor = (slug: string) => pages.find(page => page.slug === slug)
export const pagePath = (slug: string) => slug === 'overview' ? '/docs' : `/docs/${slug}`
