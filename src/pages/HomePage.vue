<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { api, type CatalogPage, type RegistryStats } from '../api'
import PackageList from '../components/PackageList.vue'

const router = useRouter()
const search = ref('')
const stats = ref<RegistryStats | null>(null)
const popular = ref<CatalogPage | null>(null)
const recent = ref<CatalogPage | null>(null)
const loading = ref(true)
const error = ref('')
onMounted(async () => {
  try {
    const result = await Promise.all([
      api<RegistryStats>('/api/v1/stats'),
      api<CatalogPage>('/api/v1/catalog?sort=popular'),
      api<CatalogPage>('/api/v1/catalog?sort=recent')
    ])
    ;[stats.value, popular.value, recent.value] = result
  } catch (cause) { error.value = cause instanceof Error ? cause.message : 'Registry unavailable' }
  finally { loading.value = false }
})
function submitSearch() { void router.push({ path: '/packages', query: { q: search.value } }) }
</script>

<template>
  <section class="intro">
    <p class="eyebrow">The official Vix package registry</p>
    <h1>Find the C++ packages your project needs.</h1>
    <p>Search published libraries, inspect versions and dependencies, then add them with Vix.</p>
    <form class="search-form" role="search" @submit.prevent="submitSearch">
      <label class="sr-only" for="home-search">Search packages</label>
      <input id="home-search" v-model="search" placeholder="Search packages or publishers" autocomplete="off" />
      <button class="button" type="submit">Search packages</button>
    </form>
  </section>
  <p v-if="loading" role="status">Loading Registry data…</p>
  <div v-else-if="error" class="notice error" role="alert">{{ error }} <button class="text-button" @click="$router.go(0)">Retry</button></div>
  <template v-else>
    <section v-if="stats" class="stats-strip" aria-label="Registry statistics">
      <div><strong>{{ stats.packages.toLocaleString() }}</strong><span>Packages</span></div>
      <div><strong>{{ stats.versions.toLocaleString() }}</strong><span>Versions</span></div>
      <div><strong>{{ stats.publishers.toLocaleString() }}</strong><span>Publishers</span></div>
      <div><strong>{{ stats.downloads.toLocaleString() }}</strong><span>Completed downloads</span></div>
    </section>
    <section class="section"><div class="section-heading"><div><p class="eyebrow">Discover</p><h2>Popular packages</h2></div><RouterLink to="/packages?sort=popular">View all →</RouterLink></div>
      <PackageList v-if="popular?.packages.length" :packages="popular.packages.slice(0, 5)" />
      <p v-else class="empty-state">No packages have been published yet.</p>
    </section>
    <section class="section"><div class="section-heading"><div><p class="eyebrow">New releases</p><h2>Recently published</h2></div><RouterLink to="/packages?sort=recent">View all →</RouterLink></div>
      <PackageList v-if="recent?.packages.length" :packages="recent.packages.slice(0, 5)" />
      <p v-else class="empty-state">New packages will appear here after publication.</p>
    </section>
  </template>
</template>
