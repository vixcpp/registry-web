<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import { api, formatDate, mutation, type PackageDetails, type PackageVersion, type Publisher } from '../api'
import { account } from '../session'
import { safeExternalUrl } from '../links'

const route = useRoute()
const details = ref<PackageDetails | null>(null)
const loading = ref(true)
const error = ref('')
const copied = ref(false)
const canManage = ref(false)
const lifecycleState = ref<'published' | 'deprecated' | 'yanked' | 'revoked'>('deprecated')
const lifecycleReason = ref('')
const lifecycleBusy = ref(false)
const lifecycleMessage = ref('')
watch(() => route.fullPath, async () => {
  loading.value = true; error.value = ''; details.value = null
  const publisher = encodeURIComponent(String(route.params.publisher))
  const name = encodeURIComponent(String(route.params.package))
  try {
    details.value = await api<PackageDetails>(`/api/v1/catalog/${publisher}/${name}`)
  }
  catch (cause) { error.value = cause instanceof Error ? cause.message : 'Package unavailable' }
  finally { loading.value = false }
}, { immediate: true })
watch([account, details], async ([current, loaded], _previous, onCleanup) => {
  canManage.value = false
  if (!current || !loaded) return
  if (current.administrator) { canManage.value = true; return }
  let cancelled = false
  onCleanup(() => { cancelled = true })
  try {
    const memberships = await api<{ publishers: Publisher[] }>('/api/v1/publishers')
    if (!cancelled) canManage.value = memberships.publishers.some(item =>
      item.name === loaded.publisher && (item.role === 'owner' || item.role === 'maintainer'))
  } catch { if (!cancelled) canManage.value = false }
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
const repositoryUrl = computed(() => safeExternalUrl(selected.value?.repository))
const homepageUrl = computed(() => safeExternalUrl(selected.value?.homepage))
async function copyInstall() {
  try { await navigator.clipboard.writeText(install.value); copied.value = true; setTimeout(() => { copied.value = false }, 2000) }
  catch { copied.value = false }
}
async function changeLifecycle() {
  if (!account.value || !details.value || !selected.value || !lifecycleReason.value.trim()) return
  lifecycleBusy.value = true; lifecycleMessage.value = ''
  try {
    const path = `/api/v1/packages/${encodeURIComponent(details.value.publisher)}/${encodeURIComponent(details.value.name)}` +
      `/versions/${encodeURIComponent(selected.value.version)}/lifecycle`
    await mutation(path, 'PUT', { state: lifecycleState.value, reason: lifecycleReason.value.trim() }, account.value.csrf_token)
    details.value = await api<PackageDetails>(`/api/v1/catalog/${encodeURIComponent(details.value.publisher)}/${encodeURIComponent(details.value.name)}`)
    lifecycleReason.value = ''; lifecycleMessage.value = 'Version status updated.'
  } catch (cause) { lifecycleMessage.value = cause instanceof Error ? cause.message : 'Status update failed' }
  finally { lifecycleBusy.value = false }
}
</script>

<template>
  <p v-if="loading" role="status">Loading package…</p>
  <div v-else-if="error" class="notice error" role="alert">{{ error }}</div>
  <div v-else-if="!selected" class="notice" role="status">This package version is unavailable.</div>
  <template v-else-if="details && selected">
    <section class="page-heading package-heading">
      <p class="eyebrow"><RouterLink :to="`/publishers/${details.publisher}`">{{ details.publisher }}</RouterLink> / Package</p>
      <h1>{{ details.name }}</h1>
      <p>{{ selected.description || 'No description provided.' }}</p>
      <div class="inline-meta"><span>v{{ selected.version }}</span><span v-if="selected.state !== 'published'">{{ selected.state }}</span><span>Published {{ formatDate(selected.published_at) }}</span><span>{{ details.downloads.toLocaleString() }} downloads</span></div>
      <p v-if="selected.reason && selected.state !== 'published'" class="notice">{{ selected.state }}: {{ selected.reason }}</p>
    </section>
    <div class="detail-grid">
      <div>
        <section v-if="selected.state !== 'revoked'" class="section install-panel"><h2>Install</h2><div class="command-line"><code>{{ install }}</code><button @click="copyInstall" :aria-label="copied ? 'Copied' : 'Copy installation command'">{{ copied ? 'Copied' : 'Copy' }}</button></div></section>
        <section v-else class="section notice"><h2>Unavailable</h2><p>This version has been revoked.</p></section>
        <section class="section"><h2>README</h2><div v-if="renderedReadme" class="markdown" v-html="renderedReadme"></div><p v-else class="empty-state">This package has no README.</p></section>
        <section class="section"><h2>Dependencies for v{{ selected.version }}</h2>
          <ul v-if="selected.dependencies.length" class="simple-list"><li v-for="dependency in selected.dependencies" :key="dependency.alias"><strong>{{ dependency.alias }}</strong><span>{{ dependency.source === 'registry' ? `${dependency.publisher}/${dependency.name}` : dependency.repository }} {{ dependency.exact || dependency.compatible || '' }}</span></li></ul>
          <p v-else class="muted">No declared package dependencies.</p>
        </section>
        <section class="section"><h2>Versions</h2><ul class="simple-list"><li v-for="version in [...details.versions].reverse()" :key="version.version"><RouterLink :to="`/${details.publisher}/${details.name}/versions/${version.version}`">{{ version.version }}</RouterLink><span>{{ version.state === 'published' ? '' : version.state + ' · ' }}{{ formatDate(version.published_at) }} · {{ version.downloads.toLocaleString() }} downloads</span></li></ul></section>
        <section v-if="canManage && selected.state !== 'revoked'" class="section"><h2>Version status</h2><form class="stacked-form" @submit.prevent="changeLifecycle"><label>Status <select v-model="lifecycleState"><option value="published">Published</option><option value="deprecated">Deprecated</option><option value="yanked">Yanked</option><option v-if="account?.administrator" value="revoked">Revoked</option></select></label><label>Reason <input v-model="lifecycleReason" maxlength="500" required /></label><button class="button" :disabled="lifecycleBusy">Update status</button></form><p v-if="lifecycleMessage" role="status">{{ lifecycleMessage }}</p></section>
      </div>
      <aside class="detail-side">
        <section><h2>Package</h2><dl><dt>Publisher</dt><dd><RouterLink :to="`/publishers/${details.publisher}`">{{ details.publisher }}</RouterLink></dd><dt>License</dt><dd><a v-if="selected.license" href="https://spdx.org/licenses/" rel="noopener noreferrer" target="_blank">{{ selected.license }} ↗</a><span v-else>{{ selected.license_text ? 'License file available' : 'Not provided' }}</span></dd><dt>Source</dt><dd><a v-if="repositoryUrl" :href="repositoryUrl" rel="noopener noreferrer" target="_blank">Repository ↗</a><span v-else>Not provided</span></dd><template v-if="selected.homepage"><dt>Homepage</dt><dd><a v-if="homepageUrl" :href="homepageUrl" rel="noopener noreferrer" target="_blank">Website ↗</a><span v-else>Unavailable</span></dd></template><template v-if="selected.keywords.length"><dt>Keywords</dt><dd>{{ selected.keywords.join(', ') }}</dd></template></dl><details v-if="selected.license_text" class="section"><summary>View license text</summary><pre>{{ selected.license_text }}</pre></details></section>
        <section><h2>Downloads</h2><dl><dt>All time</dt><dd>{{ details.downloads.toLocaleString() }}</dd><dt>Last 7 days</dt><dd>{{ details.downloads_7d.toLocaleString() }}</dd><dt>Last 30 days</dt><dd>{{ details.downloads_30d.toLocaleString() }}</dd></dl>
          <div v-if="history.length" class="history-chart" role="img" :aria-label="`Daily downloads for ${details.identity}`"><div v-for="day in history" :key="day.day" class="history-bar" :style="{ height: `${Math.max(3, day.count / maxHistory * 100)}%` }" :title="`${new Date(day.day * 86400000).toLocaleDateString()}: ${day.count} downloads`"></div></div>
          <p v-else class="muted">No completed downloads recorded.</p>
        </section>
      </aside>
    </div>
  </template>
</template>
