<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import { api, formatDate, type PackageDetails, type PackageVersion } from '../api'

const route = useRoute()
const details = ref<PackageDetails | null>(null)
const loading = ref(true)
const error = ref('')
const copied = ref(false)
watch(() => route.fullPath, async () => {
  loading.value = true; error.value = ''; details.value = null
  const publisher = encodeURIComponent(String(route.params.publisher))
  const name = encodeURIComponent(String(route.params.package))
  try { details.value = await api<PackageDetails>(`/api/v1/catalog/${publisher}/${name}`) }
  catch (cause) { error.value = cause instanceof Error ? cause.message : 'Package unavailable' }
  finally { loading.value = false }
}, { immediate: true })
const selected = computed<PackageVersion | null>(() => details.value?.versions.find(
  item => item.version === (route.params.version || details.value?.latest_version)) || null)
const install = computed(() => details.value && selected.value ?
  `vix add ${details.value.identity} --version exact=${selected.value.version}` : '')
const renderedReadme = computed(() => selected.value?.readme ?
  DOMPurify.sanitize(marked.parse(selected.value.readme, { async: false }) as string,
    { USE_PROFILES: { html: true }, FORBID_TAGS: ['style', 'script', 'iframe', 'object', 'embed', 'img', 'form'] }) : '')
const history = computed(() => [...(details.value?.download_history || [])].reverse())
const maxHistory = computed(() => Math.max(1, ...history.value.map(item => item.count)))
async function copyInstall() {
  try { await navigator.clipboard.writeText(install.value); copied.value = true; setTimeout(() => { copied.value = false }, 2000) }
  catch { copied.value = false }
}
</script>

<template>
  <p v-if="loading" role="status">Loading package…</p>
  <div v-else-if="error" class="notice error" role="alert">{{ error }}</div>
  <template v-else-if="details && selected">
    <section class="page-heading package-heading">
      <p class="eyebrow"><RouterLink :to="`/publishers/${details.publisher}`">{{ details.publisher }}</RouterLink> / Package</p>
      <h1>{{ details.name }}</h1>
      <p>{{ selected.description || 'No description provided.' }}</p>
      <div class="inline-meta"><span>v{{ selected.version }}</span><span>Published {{ formatDate(selected.published_at) }}</span><span>{{ details.downloads.toLocaleString() }} downloads</span></div>
    </section>
    <div class="detail-grid">
      <div>
        <section class="section install-panel"><h2>Install</h2><div class="command-line"><code>{{ install }}</code><button @click="copyInstall" :aria-label="copied ? 'Copied' : 'Copy installation command'">{{ copied ? 'Copied' : 'Copy' }}</button></div></section>
        <section class="section"><h2>README</h2><div v-if="renderedReadme" class="markdown" v-html="renderedReadme"></div><p v-else class="empty-state">This package has no README.</p></section>
        <section class="section"><h2>Dependencies for v{{ selected.version }}</h2>
          <ul v-if="selected.dependencies.length" class="simple-list"><li v-for="dependency in selected.dependencies" :key="dependency.alias"><strong>{{ dependency.alias }}</strong><span>{{ dependency.source === 'registry' ? `${dependency.publisher}/${dependency.name}` : dependency.repository }} {{ dependency.exact || dependency.compatible || '' }}</span></li></ul>
          <p v-else class="muted">No declared package dependencies.</p>
        </section>
        <section class="section"><h2>Versions</h2><ul class="simple-list"><li v-for="version in [...details.versions].reverse()" :key="version.version"><RouterLink :to="`/${details.publisher}/${details.name}/versions/${version.version}`">{{ version.version }}</RouterLink><span>{{ formatDate(version.published_at) }} · {{ version.downloads.toLocaleString() }} downloads</span></li></ul></section>
      </div>
      <aside class="detail-side">
        <section><h2>Package</h2><dl><dt>Publisher</dt><dd><RouterLink :to="`/publishers/${details.publisher}`">{{ details.publisher }}</RouterLink></dd><dt>License</dt><dd>{{ details.license || (selected.license_text ? 'License file available' : 'Not provided') }}</dd><dt>Source</dt><dd><a v-if="details.repository?.startsWith('https://')" :href="details.repository" rel="noopener noreferrer" target="_blank">Repository ↗</a><span v-else>Not provided</span></dd></dl><details v-if="selected.license_text" class="section"><summary>View license text</summary><pre>{{ selected.license_text }}</pre></details></section>
        <section><h2>Downloads</h2><dl><dt>All time</dt><dd>{{ details.downloads.toLocaleString() }}</dd><dt>Last 7 days</dt><dd>{{ details.downloads_7d.toLocaleString() }}</dd><dt>Last 30 days</dt><dd>{{ details.downloads_30d.toLocaleString() }}</dd></dl>
          <div v-if="history.length" class="history-chart" role="img" :aria-label="`Daily downloads for ${details.identity}`"><div v-for="day in history" :key="day.day" class="history-bar" :style="{ height: `${Math.max(3, day.count / maxHistory * 100)}%` }" :title="`${new Date(day.day * 86400000).toLocaleDateString()}: ${day.count} downloads`"></div></div>
          <p v-else class="muted">No completed downloads recorded.</p>
        </section>
      </aside>
    </div>
  </template>
</template>
