<script setup lang="ts">
import { computed, nextTick, ref, watchEffect } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { chapters, pages, pageFor, pagePath } from '../docs/content'
import { renderDoc } from '../docs/render'
import { setRouteSeoData } from '../seo'
const route = useRoute(), router = useRouter()
const mobileOpen = ref(false)
const activeSlug = computed(() => String(route.params.topic || 'overview'))
const page = computed(() => pageFor(activeSlug.value))
const position = computed(() => pages.findIndex(item => item.slug === activeSlug.value))
const rendered = computed(() => page.value ? renderDoc(page.value.source) : null)
const toc = computed(() => rendered.value?.headings.filter(item => item.depth === 2 || item.depth === 3) || [])
watchEffect(() => {
  const current = page.value
  setRouteSeoData(route.path, current
    ? { title: `${current.title} | Vix.cpp Registry Documentation`, description: current.summary, indexable: true }
    : { indexable: false })
  mobileOpen.value = false
})
async function articleClick(event: MouseEvent) {
  const element = event.target as HTMLElement
  const button = element.closest<HTMLButtonElement>('button[data-copy-index]')
  if (button) {
    const index = Number(button.dataset.copyIndex), source = rendered.value?.code[index]
    if (source === undefined) return
    const label = button.getAttribute('aria-label') || 'Copy code'
    try {
      await navigator.clipboard.writeText(source)
      button.textContent = 'Copied'
      button.setAttribute('aria-label', 'Copied')
      setTimeout(() => { if (button.isConnected) { button.textContent = 'Copy'; button.setAttribute('aria-label', label) } }, 1800)
    } catch { button.textContent = 'Copy failed'; button.setAttribute('aria-label', 'Copy failed') }
    return
  }
  const link = element.closest<HTMLAnchorElement>('a[href]')
  if (!link || !link.getAttribute('href')?.startsWith('/docs')) return
  event.preventDefault()
  await router.push(link.pathname + link.hash)
  if (link.hash) await nextTick(() => document.getElementById(decodeURIComponent(link.hash.slice(1)))?.scrollIntoView())
}
</script>

<template>
  <div class="documentation">
    <header class="docs-intro"><p class="docs-kicker">Vix.cpp Registry</p><p class="docs-site-title">Documentation</p><p>Learn to discover, use, publish and maintain native C++ packages.</p></header>
    <button class="docs-mobile-toggle" type="button" :aria-expanded="mobileOpen" aria-controls="docs-sidebar" @click="mobileOpen = !mobileOpen">{{ mobileOpen ? 'Close topics' : 'Browse topics' }}</button>
    <div class="docs-layout">
      <aside id="docs-sidebar" class="docs-sidebar" :class="{ 'is-open': mobileOpen }">
        <nav aria-label="Documentation chapters">
          <section v-for="chapter in chapters" :key="chapter.title" class="docs-chapter">
            <h2>{{ chapter.title }}</h2>
            <RouterLink v-for="item in chapter.pages" :key="item.slug" :to="pagePath(item.slug)" :aria-current="item.slug === activeSlug ? 'page' : undefined" :class="{ active: item.slug === activeSlug }">{{ item.title }}</RouterLink>
          </section>
        </nav>
      </aside>
      <div class="docs-main">
        <template v-if="page && rendered">
          <div class="docs-breadcrumb"><RouterLink to="/docs">Documentation</RouterLink><span aria-hidden="true">/</span><span>{{ page.chapter }}</span></div>
          <p class="docs-summary">{{ page.summary }}</p>
          <nav v-if="toc.length >= 2" class="docs-toc" aria-label="On this page"><strong>On this page</strong><a v-for="heading in toc" :key="heading.id" :href="`#${heading.id}`" :class="{ nested: heading.depth === 3 }">{{ heading.label }}</a></nav>
          <article class="docs-article" @click="articleClick" v-html="rendered.html"></article>
          <nav class="docs-pagination" aria-label="Documentation pages"><RouterLink v-if="position > 0" :to="pagePath(pages[position - 1].slug)"><span>Previous</span>{{ pages[position - 1].title }}</RouterLink><span v-else></span><RouterLink v-if="position < pages.length - 1" :to="pagePath(pages[position + 1].slug)"><span>Next</span>{{ pages[position + 1].title }}</RouterLink></nav>
        </template>
        <article v-else class="docs-missing"><h2>Topic not found</h2><p>This documentation topic is unavailable.</p><RouterLink to="/docs">Return to the documentation overview</RouterLink></article>
      </div>
    </div>
  </div>
</template>

<style scoped src="../docs/docs.css"></style>
