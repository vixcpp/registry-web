<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api, type CatalogPage } from '../api'
import PackageList from '../components/PackageList.vue'

const route = useRoute(), router = useRouter()
const search = ref('')
const page = ref<CatalogPage | null>(null)
const loading = ref(false)
const error = ref('')
watch(() => route.fullPath, async () => {
  search.value = String(route.query.q || '')
  loading.value = true; error.value = ''
  const params = new URLSearchParams()
  if (route.query.q) params.set('q', String(route.query.q))
  if (route.query.sort) params.set('sort', String(route.query.sort))
  if (route.query.page) params.set('page', String(route.query.page))
  try { page.value = await api<CatalogPage>('/api/v1/catalog?' + params.toString()) }
  catch (cause) { page.value = null; error.value = cause instanceof Error ? cause.message : 'Search failed' }
  finally { loading.value = false }
}, { immediate: true })
function submit() { void router.push({ path: '/packages', query: { q: search.value || undefined, sort: route.query.sort || undefined } }) }
function setPage(value: number) { void router.push({ path: '/packages', query: { ...route.query, page: value } }) }
</script>

<template>
  <section class="page-heading"><p class="eyebrow">Explore</p><h1>Packages</h1><p>Search the published Registry catalog.</p></section>
  <div class="browse-controls">
    <form class="search-form" role="search" @submit.prevent="submit"><label class="sr-only" for="package-search">Search packages</label><input id="package-search" v-model="search" placeholder="Name, publisher or description" /><button class="button" type="submit">Search</button></form>
    <label>Sort <select :value="route.query.sort || ''" @change="router.push({ path: '/packages', query: { q: route.query.q || undefined, sort: ($event.target as HTMLSelectElement).value || undefined } })"><option value="">Name</option><option value="popular">Popular</option><option value="recent">Recent</option></select></label>
  </div>
  <p v-if="loading" role="status">Loading packages…</p>
  <div v-else-if="error" class="notice error" role="alert">{{ error }}</div>
  <template v-else-if="page">
    <p class="result-count">{{ page.total }} {{ page.total === 1 ? 'package' : 'packages' }}</p>
    <PackageList v-if="page.packages.length" :packages="page.packages" />
    <p v-else class="empty-state">No packages match this search.</p>
    <nav v-if="page.total > page.page_size" class="pagination" aria-label="Result pages">
      <button :disabled="page.page <= 1" @click="setPage(page!.page - 1)">Previous</button>
      <span>Page {{ page.page }} of {{ Math.ceil(page.total / page.page_size) }}</span>
      <button :disabled="page.page * page.page_size >= page.total" @click="setPage(page!.page + 1)">Next</button>
    </nav>
  </template>
</template>
