<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api, type CatalogPage } from '../api'
import StyledSelect from '../components/dashboard/StyledSelect.vue'

const route = useRoute()
const router = useRouter()
const page = ref<CatalogPage | null>(null)
const loading = ref(true)
const error = ref('')
const query = computed(() => typeof route.query.q === 'string' ? route.query.q.trim() : '')
const sort = computed(() => typeof route.query.sort === 'string' ? route.query.sort : '')
const sortOptions = [
  { value: '', label: 'Name' },
  { value: 'popular', label: 'Popular' },
  { value: 'recent', label: 'Recent' },
]
const rangeStart = computed(() => page.value?.packages.length ? (page.value.page - 1) * page.value.page_size + 1 : 0)
const rangeEnd = computed(() => page.value?.packages.length ? rangeStart.value + page.value.packages.length - 1 : 0)
let requestId = 0

async function load() {
  const currentRequest = ++requestId
  loading.value = true
  error.value = ''
  page.value = null
  const params = new URLSearchParams()
  if (query.value) params.set('q', query.value)
  if (sort.value) params.set('sort', sort.value)
  if (route.query.page) params.set('page', String(route.query.page))
  try {
    const result = await api<CatalogPage>('/api/v1/catalog?' + params.toString())
    if (currentRequest === requestId) page.value = result
  } catch (cause) {
    if (currentRequest === requestId) error.value = cause instanceof Error ? cause.message : 'Could not load packages.'
  } finally {
    if (currentRequest === requestId) loading.value = false
  }
}
watch(() => route.fullPath, () => { void load() }, { immediate: true })

function setSort(value: string) {
  if (value === sort.value) return
  void router.push({ path: '/packages', query: { ...route.query, sort: value || undefined, page: undefined } })
}
function setPage(value: number) {
  void router.push({ path: '/packages', query: { ...route.query, page: value === 1 ? undefined : String(value) } })
}
function clearSearch() {
  void router.push({ path: '/packages', query: { ...route.query, q: undefined, page: undefined } })
}
</script>

<template>
  <div class="browse-page">
    <section class="catalog" aria-labelledby="catalog-title" :aria-busy="loading">
      <div class="catalog-heading">
        <h1 id="catalog-title">{{ query ? 'Search Packages' : 'Explore Packages' }}</h1>
        <div class="catalog-heading-actions">
          <button v-if="query" class="clear-search" type="button" @click="clearSearch">Clear search</button>
          <div class="catalog-sort">
            <label for="catalog-sort">Sort by</label>
            <StyledSelect id="catalog-sort" :model-value="sort" :options="sortOptions" aria-label="Sort packages" compact @update:model-value="setSort" />
          </div>
        </div>
      </div>

      <div v-if="loading" class="catalog-state catalog-loading" role="status">
        <span>Loading packages…</span>
        <div v-for="index in 5" :key="index" class="loading-row" aria-hidden="true"><i /><i /></div>
      </div>
      <div v-else-if="error" class="catalog-state" role="alert">
        <h2>Packages could not be loaded</h2>
        <p>{{ error }}</p>
        <button class="catalog-action" type="button" @click="load">Retry</button>
      </div>
      <ul v-else-if="page?.packages.length" class="catalog-list">
        <li v-for="item in page.packages" :key="item.identity">
          <RouterLink class="catalog-row" :to="`/${item.publisher}/${item.name}`">
            <span class="catalog-copy">
              <span class="catalog-name">{{ item.identity }}</span>
              <span class="catalog-description">{{ item.description || 'No description provided.' }}</span>
            </span>
            <span class="catalog-meta">
              <span v-if="item.latest_version">v{{ item.latest_version }}</span>
              <span>{{ item.downloads.toLocaleString() }} downloads</span>
            </span>
            <svg class="catalog-chevron" viewBox="0 0 20 20" aria-hidden="true"><path d="m7.5 4.5 5.5 5.5-5.5 5.5" /></svg>
          </RouterLink>
        </li>
      </ul>
      <div v-else class="catalog-state">
        <h2>{{ query ? 'No matching packages' : page?.total ? 'No packages on this page' : 'No packages yet' }}</h2>
        <p v-if="query">No packages match “{{ query }}”. Try another search or browse the full catalog.</p>
        <p v-else-if="page?.total">Return to the first page to continue browsing.</p>
        <p v-else>The catalog is empty for now.</p>
        <button v-if="query" class="catalog-action" type="button" @click="clearSearch">Browse all packages</button>
        <button v-else-if="page?.total" class="catalog-action" type="button" @click="setPage(1)">First page</button>
      </div>

      <nav v-if="page && page.total > 0" class="catalog-pagination" aria-label="Package result pages">
        <p v-if="page.packages.length">Showing {{ rangeStart }} to {{ rangeEnd }} of {{ page.total }} {{ page.total === 1 ? 'package' : 'packages' }}</p>
        <p v-else>{{ page.total }} {{ page.total === 1 ? 'package' : 'packages' }} in the catalog</p>
        <div class="pagination-actions">
          <button type="button" :disabled="page.page <= 1" @click="setPage(page!.page - 1)">Previous</button>
          <button type="button" :disabled="page.page * page.page_size >= page.total" @click="setPage(page!.page + 1)">Next</button>
        </div>
      </nav>
    </section>
  </div>
</template>

<style scoped>
:global(body:has(.browse-page)){min-width:0}
.browse-page{width:min(960px,100%);margin:0 auto}
.catalog{border:1px solid var(--line);background:var(--canvas)}
.catalog-heading{display:flex;align-items:center;justify-content:space-between;gap:1rem;min-height:65px;padding:.8rem 1.25rem;background:var(--surface)}
.catalog-heading h1{margin:0;color:var(--ink);font-size:1.16rem;font-weight:700;line-height:1.3;letter-spacing:-.025em}
.catalog-heading-actions{display:flex;align-items:center;justify-content:flex-end;gap:1rem;min-width:0}
.catalog-sort{display:flex;align-items:center;gap:.55rem;min-width:0}
.catalog-sort label{color:var(--muted);font-size:.78rem;white-space:nowrap}
.catalog-sort :deep(.styled-select){width:125px;flex:none}
.catalog-sort :deep(.select-trigger){background:var(--canvas)}
.clear-search{padding:.25rem 0;border:0;background:none;color:var(--accent);font-size:.81rem;font-weight:600;white-space:nowrap}
.clear-search:hover{text-decoration:underline}
.catalog-list{list-style:none;margin:0;padding:0}
.catalog-list li{border-top:1px solid var(--line)}
.catalog-row{display:grid;grid-template-columns:minmax(0,1fr) auto 16px;align-items:center;gap:1.1rem;min-height:72px;padding:.75rem 1.25rem;color:var(--ink);text-decoration:none;transition:background-color .15s ease}
.catalog-row:hover{background:var(--soft);text-decoration:none}
.catalog-row:focus-visible{position:relative;z-index:1;outline:2px solid var(--focus);outline-offset:-2px;background:var(--soft)}
.catalog-copy{display:flex;flex-direction:column;gap:.1rem;min-width:0}
.catalog-name{color:var(--accent);font-size:.94rem;font-weight:650;line-height:1.35;overflow-wrap:anywhere}
.catalog-description{color:var(--muted);font-size:.83rem;line-height:1.4;overflow-wrap:anywhere}
.catalog-meta{display:flex;align-items:center;justify-content:flex-end;gap:1rem;color:var(--muted);font-size:.77rem;white-space:nowrap}
.catalog-chevron{width:16px;height:16px;fill:none;stroke:var(--muted);stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.catalog-row:hover .catalog-chevron,.catalog-row:focus-visible .catalog-chevron{stroke:var(--accent)}
.catalog-pagination{display:flex;justify-content:space-between;align-items:center;gap:1rem;min-height:65px;padding:.7rem 1.25rem;border-top:1px solid var(--line);color:var(--muted);font-size:.8rem}
.catalog-pagination p{margin:0}
.pagination-actions{display:flex;gap:.45rem}
.pagination-actions button,.catalog-action{min-height:36px;padding:.4rem .75rem;border:1px solid var(--line);border-radius:4px;background:var(--surface);color:var(--ink);font-size:.8rem;font-weight:600}
.pagination-actions button:not(:disabled):hover,.catalog-action:hover{border-color:var(--accent);color:var(--accent);background:var(--soft)}
.pagination-actions button:disabled{opacity:.48}
.catalog-state{min-height:170px;padding:2.2rem 1.25rem;border-top:1px solid var(--line);text-align:center}
.catalog-state h2{margin:0 0 .35rem;font-size:1rem;font-weight:650}
.catalog-state p{max-width:520px;margin:0 auto .9rem;color:var(--muted);font-size:.85rem}
.catalog-state p:last-child{margin-bottom:0}
.catalog-loading{padding:1.15rem 1.25rem;color:var(--muted);font-size:.84rem;text-align:left}
.loading-row{display:flex;flex-direction:column;gap:.4rem;padding:.9rem 0;border-bottom:1px solid var(--line)}
.loading-row i{display:block;width:32%;height:.7rem;border-radius:2px;background:var(--soft)}
.loading-row i+i{width:65%;height:.5rem}
@media(max-width:650px){
  .catalog-heading{flex-wrap:wrap;gap:.6rem;padding:.8rem .9rem}
  .catalog-heading-actions{width:100%;justify-content:space-between;gap:.5rem}
  .catalog-heading-actions .catalog-sort:only-child{margin-left:auto}
  .catalog-row{grid-template-columns:minmax(0,1fr) 16px;gap:.2rem .5rem;min-height:78px;padding:.7rem .9rem}
  .catalog-copy{grid-column:1;grid-row:1}
  .catalog-meta{grid-column:1;grid-row:2;justify-content:flex-start;flex-wrap:wrap;gap:.15rem .7rem;white-space:normal}
  .catalog-chevron{grid-column:2;grid-row:1 / 3}
  .catalog-pagination{flex-wrap:wrap;padding:.7rem .9rem}
  .catalog-state{padding:1.7rem .9rem}
}
@media(max-width:380px){.catalog-pagination{justify-content:center;text-align:center}.pagination-actions{width:100%;justify-content:center}}
@media(max-width:360px){
  :global(body:has(.browse-page) .header-inner){grid-template-columns:auto minmax(0,1fr) auto}
  :global(body:has(.browse-page) .site-header nav){grid-column:1 / -1;grid-row:2;justify-self:start}
  :global(body:has(.browse-page) .header-search){grid-row:3}
}
@media(prefers-reduced-motion:reduce){.catalog-row{transition:none}}
</style>
