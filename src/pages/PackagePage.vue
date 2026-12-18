<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Marked, Renderer } from 'marked'
import DOMPurify from 'dompurify'
import { ApiError, api, formatDate, mutation, type PackageDetails, type PackageVersion, type Publisher } from '../api'
import { account } from '../session'
import { safeExternalUrl } from '../links'
import { setRouteSeoData } from '../seo'

type Section = 'overview' | 'versions' | 'dependencies' | 'downloads' | 'manage'
type Heading = { id: string; label: string; depth: number }
const route = useRoute()
const router = useRouter()
const details = ref<PackageDetails | null>(null)
const loading = ref(true)
const error = ref('')
const membershipAllowsManagement = ref(false)
const permissionLoading = ref(false)
const installMessage = ref('')
const codeCopyMessage = ref('')
const lifecycleState = ref<PackageVersion['state']>('deprecated')
const lifecycleReason = ref('')
const lifecycleBusy = ref(false)
const lifecycleMessage = ref('')
let packageRequest = 0
let permissionRequest = 0
let installTimer: ReturnType<typeof setTimeout> | undefined
let codeTimer: ReturnType<typeof setTimeout> | undefined

async function loadPackage() {
  const current = ++packageRequest
  loading.value = true
  error.value = ''
  details.value = null
  membershipAllowsManagement.value = false
  const publisher = encodeURIComponent(String(route.params.publisher))
  const name = encodeURIComponent(String(route.params.package))
  try {
    const result = await api<PackageDetails>(`/api/v1/catalog/${publisher}/${name}`)
    if (current === packageRequest) details.value = result
  } catch (cause) {
    if (current === packageRequest) error.value = cause instanceof ApiError && cause.status === 404
      ? 'Package not found.' : cause instanceof Error ? cause.message : 'Package unavailable.'
  } finally {
    if (current === packageRequest) loading.value = false
  }
}
watch(() => [route.params.publisher, route.params.package], () => { void loadPackage() }, { immediate: true })

watch(() => [account.value?.id, account.value?.administrator, details.value?.publisher], async () => {
  const current = ++permissionRequest
  membershipAllowsManagement.value = false
  permissionLoading.value = false
  if (!account.value || account.value.administrator || !details.value) return
  permissionLoading.value = true
  try {
    const result = await api<{ publishers: Publisher[] }>('/api/v1/publishers')
    if (current === permissionRequest) membershipAllowsManagement.value = result.publishers.some(item =>
      item.name === details.value?.publisher && (item.role === 'owner' || item.role === 'maintainer'))
  } catch {
    if (current === permissionRequest) membershipAllowsManagement.value = false
  } finally {
    if (current === permissionRequest) permissionLoading.value = false
  }
}, { immediate: true })

const selected = computed<PackageVersion | null>(() => details.value?.versions.find(item =>
  item.version === (route.params.version || details.value?.latest_version)) || null)
watch(() => [route.path, loading.value, details.value, selected.value, error.value], () => {
  const path = route.path
  const identity = `${String(route.params.publisher)}/${String(route.params.package)}`
  if (loading.value || !details.value || details.value.identity !== identity || !selected.value) {
    setRouteSeoData(path, { indexable: false })
    return
  }
  setRouteSeoData(path, {
    title: `${details.value.identity}${route.params.version ? ` ${selected.value.version}` : ''} | Vix.cpp Registry`,
    description: selected.value.description || details.value.description ||
      `Explore ${details.value.identity} on the official Vix.cpp Registry.`,
    indexable: selected.value.state === 'published' || selected.value.state === 'deprecated',
  })
}, { immediate: true })
const isLatest = computed(() => !!selected.value && selected.value.version === details.value?.latest_version)
const canManage = computed(() => !!account.value && !permissionLoading.value &&
  (account.value.administrator || membershipAllowsManagement.value))
const tabs = computed<{ id: Section; label: string }[]>(() => [
  { id: 'overview', label: 'Overview' },
  { id: 'versions', label: 'Versions' },
  { id: 'dependencies', label: 'Dependencies' },
  { id: 'downloads', label: 'Downloads' },
  ...(canManage.value && selected.value?.state !== 'revoked' ? [{ id: 'manage' as Section, label: 'Manage' }] : []),
])
const activeTab = computed<Section>(() => {
  const requested = route.query.tab
  return tabs.value.some(tab => tab.id === requested) ? requested as Section : 'overview'
})
const install = computed(() => details.value && selected.value
  ? `vix add ${details.value.identity} --version exact=${selected.value.version}` : '')
const history = computed(() => details.value?.download_history || [])
const maxHistory = computed(() => Math.max(1, ...history.value.map(day => day.count)))
const hasHistory = computed(() => history.value.some(day => day.count > 0))

function tabTo(id: Section) {
  return { path: route.path, query: { ...route.query, tab: id === 'overview' ? undefined : id } }
}
async function onTabKeydown(event: KeyboardEvent) {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
  const index = tabs.value.findIndex(tab => tab.id === activeTab.value)
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.value.length - 1
    : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.value.length) % tabs.value.length
  event.preventDefault()
  await router.push(tabTo(tabs.value[next].id))
  await nextTick()
  document.querySelector<HTMLElement>(`#package-tab-${tabs.value[next].id}`)?.focus()
}

function safeHttpUrl(value: string | null | undefined): boolean {
  return safeExternalUrl(value) !== null
}
function readmeDocument(source: string): { html: string; headings: Heading[] } {
  const headings: Heading[] = []
  const used = new Map<string, number>()
  const renderer = new Renderer()
  renderer.heading = function ({ tokens, depth }) {
    const content = this.parser.parseInline(tokens)
    const plain = document.createElement('span')
    plain.innerHTML = DOMPurify.sanitize(content, { USE_PROFILES: { html: true } })
    const label = plain.textContent?.trim() || 'Section'
    const base = label.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'section'
    const count = used.get(base) || 0
    used.set(base, count + 1)
    const id = `readme-${base}${count ? `-${count + 1}` : ''}`
    headings.push({ id, label, depth })
    return `<h${depth} id="${id}">${content}</h${depth}>`
  }
  const parser = new Marked({ renderer })
  const raw = parser.parse(source, { async: false }) as string
  const sanitized = DOMPurify.sanitize(raw, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['style', 'script', 'iframe', 'object', 'embed', 'form'],
  })
  const container = document.createElement('div')
  container.innerHTML = sanitized
  for (const link of container.querySelectorAll('a')) {
    const href = link.getAttribute('href') || ''
    if (href.startsWith('#')) {
      const slug = href.slice(1)
      link.setAttribute('href', `#readme-${slug}`)
    } else if (safeHttpUrl(href)) {
      link.setAttribute('target', '_blank')
      link.setAttribute('rel', 'noopener noreferrer')
    } else if (!href.startsWith('mailto:')) {
      const label = document.createElement('span')
      label.className = 'readme-unavailable-link'
      label.textContent = link.textContent
      label.title = 'Relative file links are unavailable in the Registry'
      link.replaceWith(label)
    }
  }
  for (const image of container.querySelectorAll('img')) {
    if (!safeHttpUrl(image.getAttribute('src')) || !image.getAttribute('src')?.startsWith('https://'))
      image.replaceWith(document.createTextNode(image.alt))
    else {
      image.loading = 'lazy'
      image.referrerPolicy = 'no-referrer'
    }
  }
  for (const pre of container.querySelectorAll('pre')) {
    const wrap = document.createElement('div')
    wrap.className = 'readme-code'
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'readme-code-copy'
    button.setAttribute('aria-label', 'Copy code block')
    button.textContent = 'Copy'
    pre.parentNode?.insertBefore(wrap, pre)
    wrap.append(button, pre)
  }
  return { html: container.innerHTML, headings: headings.length >= 2 ? headings : [] }
}
const readme = computed(() => selected.value?.readme ? readmeDocument(selected.value.readme) : { html: '', headings: [] })

watch(() => [route.params.publisher, route.params.package, route.params.version, account.value?.id], () => {
  installMessage.value = ''
  codeCopyMessage.value = ''
  lifecycleMessage.value = ''
  lifecycleReason.value = ''
  lifecycleState.value = 'deprecated'
})
onUnmounted(() => {
  packageRequest++
  permissionRequest++
  if (installTimer) clearTimeout(installTimer)
  if (codeTimer) clearTimeout(codeTimer)
})
async function copyInstall() {
  if (!install.value) return
  try {
    await navigator.clipboard.writeText(install.value)
    installMessage.value = 'Copied'
  } catch { installMessage.value = 'Copy failed' }
  if (installTimer) clearTimeout(installTimer)
  installTimer = setTimeout(() => { installMessage.value = '' }, 2400)
}
async function onReadmeClick(event: MouseEvent) {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('.readme-code-copy')
  if (!button) return
  const code = button.parentElement?.querySelector('pre')?.textContent || ''
  try {
    await navigator.clipboard.writeText(code)
    button.textContent = 'Copied'
    codeCopyMessage.value = 'Code copied'
  } catch {
    button.textContent = 'Copy failed'
    codeCopyMessage.value = 'Could not copy code'
  }
  if (codeTimer) clearTimeout(codeTimer)
  codeTimer = setTimeout(() => { button.textContent = 'Copy'; codeCopyMessage.value = '' }, 2400)
}
async function changeLifecycle() {
  if (!account.value || !details.value || !selected.value || !canManage.value ||
      selected.value.state === 'revoked' || !lifecycleReason.value.trim() || lifecycleBusy.value) return
  const publisher = details.value.publisher
  const name = details.value.name
  const version = selected.value.version
  const state = lifecycleState.value
  const reason = lifecycleReason.value.trim()
  if (!window.confirm(`Change ${publisher}/${name} v${version} to ${state}?`)) return
  lifecycleBusy.value = true
  lifecycleMessage.value = ''
  const current = packageRequest
  try {
    const base = `/api/v1/packages/${encodeURIComponent(publisher)}/${encodeURIComponent(name)}`
    await mutation(`${base}/versions/${encodeURIComponent(version)}/lifecycle`,
      'PUT', { state, reason }, account.value.csrf_token)
    const refreshed = await api<PackageDetails>(
      `/api/v1/catalog/${encodeURIComponent(publisher)}/${encodeURIComponent(name)}`)
    if (current === packageRequest) {
      details.value = refreshed
      lifecycleReason.value = ''
      lifecycleMessage.value = 'Version status updated.'
    }
  } catch (cause) {
    if (current === packageRequest) lifecycleMessage.value = cause instanceof Error
      ? cause.message : 'Status update failed.'
  } finally {
    lifecycleBusy.value = false
  }
}
</script>

<template>
  <div class="package-page">
    <div v-if="loading" class="package-feedback" role="status">Loading package…</div>
    <div v-else-if="error" class="package-feedback" role="alert">
      <h1>{{ error === 'Package not found.' ? error : 'Package unavailable' }}</h1>
      <p v-if="error !== 'Package not found.'">{{ error }}</p>
      <button type="button" class="package-button" @click="loadPackage">Retry</button>
      <RouterLink to="/packages">Browse packages</RouterLink>
    </div>
    <div v-else-if="details && !selected" class="package-feedback" role="alert">
      <h1>Version not found</h1>
      <p>The requested version of {{ details.identity }} is unavailable.</p>
      <RouterLink :to="`/${details.publisher}/${details.name}`">View the latest available version</RouterLink>
    </div>
    <template v-else-if="details && selected">
      <header class="package-identity">
        <div class="package-title-line">
          <h1><RouterLink :to="`/publishers/${details.publisher}`">{{ details.publisher }}</RouterLink><span class="title-slash">/</span>{{ details.name }}</h1>
          <span class="version-number">v{{ selected.version }}</span>
          <span v-if="isLatest" class="package-badge latest">latest</span>
          <span v-if="selected.state !== 'published'" class="package-badge lifecycle">{{ selected.state }}</span>
        </div>
        <p class="package-description">{{ selected.description || 'No description provided.' }}</p>
        <div class="identity-meta">
          <span v-if="selected.published_at !== null">Published {{ formatDate(selected.published_at) }}</span>
          <span>{{ selected.downloads.toLocaleString() }} version downloads</span>
          <span v-if="selected.license">{{ selected.license }} license</span>
        </div>
        <p v-if="selected.state !== 'published'" class="lifecycle-notice" role="status">
          <strong>{{ selected.state === 'revoked' ? 'Unavailable' : selected.state === 'yanked' ? 'Withdrawn from new selection' : 'Deprecated' }}.</strong>
          <span v-if="selected.reason"> {{ selected.reason }}</span>
        </p>
        <p v-if="lifecycleMessage && activeTab !== 'manage'" class="lifecycle-feedback" role="status">{{ lifecycleMessage }}</p>
      </header>

      <div class="package-tabs" role="tablist" aria-label="Package sections" @keydown="onTabKeydown">
        <RouterLink v-for="tab in tabs" :id="`package-tab-${tab.id}`" :key="tab.id" :to="tabTo(tab.id)"
          role="tab" :aria-selected="activeTab === tab.id" :aria-controls="activeTab === tab.id ? `package-panel-${tab.id}` : undefined"
          :tabindex="activeTab === tab.id ? 0 : -1" :class="{ active: activeTab === tab.id }">{{ tab.label }}</RouterLink>
      </div>

      <div v-if="activeTab === 'overview'" id="package-panel-overview" role="tabpanel" aria-labelledby="package-tab-overview" class="overview-grid">
        <article class="readme-column" aria-label="Package README">
          <h2 class="sr-only">README</h2>
          <div v-if="readme.html" class="package-markdown" v-html="readme.html" @click="onReadmeClick"></div>
          <p v-else class="package-empty">This version has no README.</p>
          <p class="sr-only" role="status">{{ codeCopyMessage }}</p>
        </article>
        <aside class="package-sidebar" aria-label="Installation and package information">
          <section class="install-section">
            <h2>Install package</h2>
            <template v-if="selected.state !== 'revoked'">
              <p>Use the Vix.cpp CLI in a native project.</p>
              <div class="install-command"><code>{{ install }}</code><button type="button" :aria-label="installMessage === 'Copied' ? 'Installation command copied' : 'Copy installation command'" @click="copyInstall">{{ installMessage || 'Copy' }}</button></div>
              <RouterLink class="sidebar-help" to="/docs/install">Installation guide →</RouterLink>
            </template>
            <p v-else class="sidebar-warning">This version has been revoked and cannot be installed.</p>
          </section>
          <section class="sidebar-section">
            <h2>Package information</h2>
            <dl>
              <dt>Publisher</dt><dd><RouterLink :to="`/publishers/${details.publisher}`">{{ details.publisher }}</RouterLink></dd>
              <dt v-if="!isLatest">Latest version</dt><dd v-if="!isLatest"><RouterLink :to="`/${details.publisher}/${details.name}`">v{{ details.latest_version }}</RouterLink></dd>
              <dt>Dependencies</dt><dd>{{ selected.dependencies.length }} direct</dd>
              <dt v-if="safeHttpUrl(selected.repository)">Repository</dt><dd v-if="safeHttpUrl(selected.repository)"><a :href="safeExternalUrl(selected.repository)!" target="_blank" rel="noopener noreferrer">View source ↗</a></dd>
              <dt v-if="safeHttpUrl(selected.homepage)">Website</dt><dd v-if="safeHttpUrl(selected.homepage)"><a :href="safeExternalUrl(selected.homepage)!" target="_blank" rel="noopener noreferrer">Visit website ↗</a></dd>
            </dl>
            <details v-if="selected.license_text" class="license-details"><summary>View license text</summary><pre>{{ selected.license_text }}</pre></details>
          </section>
          <nav v-if="readme.headings.length" class="readme-navigation" aria-label="README contents">
            <h2>On this page</h2>
            <a v-for="heading in readme.headings" :key="heading.id" :href="`#${heading.id}`" :class="{ nested: heading.depth > 2 }">{{ heading.label }}</a>
          </nav>
        </aside>
      </div>

      <section v-else-if="activeTab === 'versions'" id="package-panel-versions" role="tabpanel" aria-labelledby="package-tab-versions" class="package-panel">
        <h2>Versions</h2>
        <p class="panel-intro">Published releases of {{ details.identity }}.</p>
        <ul class="version-list">
          <li v-for="version in [...details.versions].reverse()" :key="version.version">
            <RouterLink :to="{ path: `/${details.publisher}/${details.name}/versions/${version.version}`, query: { tab: 'versions' } }" :aria-current="selected.version === version.version ? 'page' : undefined">v{{ version.version }}</RouterLink>
            <span v-if="version.version === details.latest_version" class="package-badge latest">latest</span>
            <span v-if="version.state !== 'published'" class="package-badge lifecycle">{{ version.state }}</span>
            <span class="version-details">{{ formatDate(version.published_at) }} · {{ version.downloads.toLocaleString() }} downloads</span>
          </li>
        </ul>
      </section>

      <section v-else-if="activeTab === 'dependencies'" id="package-panel-dependencies" role="tabpanel" aria-labelledby="package-tab-dependencies" class="package-panel">
        <h2>Dependencies for v{{ selected.version }}</h2>
        <p class="panel-intro">Direct dependencies declared by this release.</p>
        <ul v-if="selected.dependencies.length" class="dependency-list">
          <li v-for="(dependency, index) in selected.dependencies" :key="`${dependency.alias}-${index}`">
            <div><strong>{{ dependency.alias }}</strong><span class="dependency-source">{{ dependency.source === 'registry' ? 'Registry' : 'Git' }}</span></div>
            <RouterLink v-if="dependency.source === 'registry' && dependency.publisher && dependency.name" :to="`/${dependency.publisher}/${dependency.name}`">{{ dependency.publisher }}/{{ dependency.name }}</RouterLink>
            <a v-else-if="dependency.source === 'git' && safeHttpUrl(dependency.repository)" :href="safeExternalUrl(dependency.repository)!" target="_blank" rel="noopener noreferrer">{{ dependency.repository }}</a>
            <span v-else class="dependency-target">{{ dependency.repository || 'Target unavailable' }}</span>
            <small v-if="dependency.exact || dependency.compatible">{{ dependency.exact ? 'Exact' : 'Compatible' }} {{ dependency.exact || dependency.compatible }}</small>
          </li>
        </ul>
        <p v-else class="package-empty">This version declares no direct dependencies.</p>
      </section>

      <section v-else-if="activeTab === 'downloads'" id="package-panel-downloads" role="tabpanel" aria-labelledby="package-tab-downloads" class="package-panel">
        <h2>Downloads</h2>
        <div class="download-summary">
          <div><strong>{{ details.downloads.toLocaleString() }}</strong><span>All time</span></div>
          <div><strong>{{ details.downloads_7d.toLocaleString() }}</strong><span>Last 7 days</span></div>
          <div><strong>{{ details.downloads_30d.toLocaleString() }}</strong><span>Last 30 days</span></div>
          <div><strong>{{ selected.downloads.toLocaleString() }}</strong><span>Selected version</span></div>
        </div>
        <div v-if="hasHistory" class="download-history">
          <h3>Daily downloads · last 30 days</h3>
          <div class="download-bars" role="img" :aria-label="`Daily download history for ${details.identity}, last 30 days`">
            <div v-for="day in history" :key="day.day" :style="{ height: day.count ? `${Math.max(3, day.count / maxHistory * 100)}%` : '0' }" :title="`${new Date(day.day * 86400000).toLocaleDateString()}: ${day.count} downloads`"></div>
          </div>
          <div class="chart-axis"><span>30 days ago</span><span>Today</span></div>
        </div>
        <p v-else class="package-empty">No completed downloads have been recorded.</p>
        <RouterLink class="sidebar-help" to="/docs/statistics">How downloads are counted →</RouterLink>
      </section>

      <section v-else-if="activeTab === 'manage'" id="package-panel-manage" role="tabpanel" aria-labelledby="package-tab-manage" class="package-panel">
        <h2>Manage v{{ selected.version }}</h2>
        <p class="panel-intro">Change this release’s lifecycle status. Revocation is permanent.</p>
        <form class="lifecycle-form" @submit.prevent="changeLifecycle">
          <label for="lifecycle-state">New status</label>
          <select id="lifecycle-state" v-model="lifecycleState">
            <option value="published">Published</option><option value="deprecated">Deprecated</option>
            <option value="yanked">Yanked</option><option v-if="account?.administrator" value="revoked">Revoked</option>
          </select>
          <label for="lifecycle-reason">Reason</label>
          <input id="lifecycle-reason" v-model="lifecycleReason" maxlength="500" required placeholder="Explain this change" />
          <button type="submit" class="package-button" :disabled="lifecycleBusy || !lifecycleReason.trim()">{{ lifecycleBusy ? 'Updating…' : 'Update status' }}</button>
        </form>
        <p v-if="lifecycleMessage" class="lifecycle-feedback" role="status">{{ lifecycleMessage }}</p>
      </section>
    </template>
  </div>
</template>

<style scoped>
:global(body:has(.package-page)){min-width:0}
:global(body:has(.package-page) main){padding-top:2.25rem}
.package-page{width:min(1040px,100%);margin:0 auto;min-width:0}
.package-feedback{display:flex;flex-wrap:wrap;align-items:center;gap:.8rem;min-height:180px;max-width:650px}
.package-feedback h1{width:100%;margin:0;font-size:1.45rem}
.package-feedback p{width:100%;margin:0;color:var(--muted)}
.package-button{min-height:39px;padding:.48rem .85rem;border:1px solid var(--button-bg);border-radius:5px;background:var(--button-bg);color:var(--accent-ink);font-size:.85rem;font-weight:650}
.package-button:hover:not(:disabled){filter:brightness(.94)}
.package-identity{min-width:0}
.package-title-line{display:flex;align-items:baseline;flex-wrap:wrap;gap:.35rem .65rem}
.package-title-line h1{min-width:0;margin:0;font-size:clamp(1.55rem,2.6vw,2.25rem);font-weight:750;line-height:1.18;letter-spacing:-.035em;overflow-wrap:anywhere}
.package-title-line h1 a{color:var(--accent)}
.title-slash{margin:0 .1em;color:var(--muted);font-weight:400}
.version-number{color:var(--muted);font-size:1rem;font-weight:550;white-space:nowrap}
.package-badge{display:inline-flex;align-items:center;min-height:22px;padding:.12rem .42rem;border:1px solid var(--line);border-radius:3px;color:var(--muted);font-size:.69rem;font-weight:650;line-height:1.15;text-transform:lowercase;white-space:nowrap}
.package-badge.latest{border-color:var(--accent);color:var(--accent)}
.package-badge.lifecycle{color:var(--warning)}
.package-description{max-width:750px;margin:.75rem 0 .5rem;color:var(--ink);font-size:.98rem;line-height:1.5}
.identity-meta{display:flex;flex-wrap:wrap;gap:.3rem 1.1rem;color:var(--muted);font-size:.78rem}
.lifecycle-notice{max-width:760px;margin:1rem 0 0;padding:.65rem .8rem;border-left:2px solid var(--warning);background:var(--soft);color:var(--ink);font-size:.84rem}
.package-tabs{display:flex;gap:.2rem;max-width:100%;margin-top:1.75rem;border-bottom:1px solid var(--line);overflow-x:auto;overflow-y:hidden;scrollbar-width:none}
.package-tabs::-webkit-scrollbar{display:none}
.package-tabs a{position:relative;top:1px;display:inline-flex;align-items:center;flex:none;min-height:40px;padding:.47rem .85rem;border:1px solid transparent;border-bottom-color:transparent;border-radius:4px 4px 0 0;color:var(--muted);font-size:.84rem;font-weight:550;white-space:nowrap;text-decoration:none}
.package-tabs a:hover{color:var(--accent);background:var(--soft)}
.package-tabs a.active{border-color:var(--line);border-bottom-color:var(--canvas);background:var(--surface);color:var(--accent);font-weight:650}
.package-tabs a:focus-visible{outline:2px solid var(--focus);outline-offset:-2px}
.overview-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(245px,280px);align-items:start;gap:2.75rem;margin-top:1.7rem}
.readme-column{width:100%;max-width:100%;min-width:0}
.package-empty{margin:1rem 0;color:var(--muted);font-size:.88rem}
.package-sidebar{min-width:0;color:var(--ink)}
.package-sidebar section+section,.readme-navigation{margin-top:1.8rem}
.package-sidebar h2,.readme-navigation h2{margin:0 0 .55rem;font-size:.94rem;font-weight:700;line-height:1.3}
.install-section>p{margin:0 0 .65rem;color:var(--muted);font-size:.82rem}
.install-command{display:flex;align-items:stretch;min-width:0;border:1px solid var(--line);border-radius:4px;background:var(--surface)}
.install-command code{display:block;flex:1;min-width:0;padding:.7rem .65rem;color:var(--ink);font-size:.76rem;overflow-wrap:anywhere}
.install-command button{flex:none;padding:.35rem .6rem;border:0;border-left:1px solid var(--line);background:transparent;color:var(--accent);font-size:.75rem;font-weight:700}
.install-command button:hover{background:var(--soft)}
.sidebar-help{display:inline-block;margin-top:.55rem;font-size:.79rem}
.sidebar-warning{color:var(--warning)!important}
.sidebar-section dl{display:grid;grid-template-columns:100px minmax(0,1fr);gap:.48rem .65rem;font-size:.8rem}
.sidebar-section dt{color:var(--muted)}
.sidebar-section dd{min-width:0;margin:0;text-align:left;overflow-wrap:anywhere}
.license-details{margin-top:1rem;font-size:.8rem}
.license-details summary{color:var(--accent);cursor:pointer}
.license-details pre{max-height:260px;overflow:auto;padding:.7rem;border:1px solid var(--line);background:var(--surface);font-size:.72rem;white-space:pre-wrap;overflow-wrap:anywhere}
.readme-navigation{display:flex;flex-direction:column;align-items:start;gap:.36rem}
.readme-navigation h2{margin-bottom:.1rem}
.readme-navigation a{font-size:.78rem;line-height:1.35;overflow-wrap:anywhere}
.readme-navigation a.nested{padding-left:.7rem}
.package-markdown{color:var(--ink);font-size:.9rem;line-height:1.65;overflow-wrap:anywhere}
.package-markdown :deep(:is(h1,h2,h3,h4,h5,h6)){margin:1.4rem 0 .55rem;line-height:1.3;letter-spacing:-.025em;scroll-margin-top:1.5rem}
.package-markdown :deep(:first-child){margin-top:0}
.package-markdown :deep(h1){font-size:1.5rem}
.package-markdown :deep(h2){font-size:1.23rem}
.package-markdown :deep(h3){font-size:1.05rem}
.package-markdown :deep(:is(h4,h5,h6)){font-size:.95rem}
.package-markdown :deep(p){margin:.65rem 0}
.package-markdown :deep(:is(ul,ol)){margin:.65rem 0;padding-left:1.5rem}
.package-markdown :deep(li+li){margin-top:.22rem}
.package-markdown :deep(blockquote){margin:1rem 0;padding:.25rem 0 .25rem .9rem;border-left:2px solid var(--line);color:var(--muted)}
.package-markdown :deep(hr){margin:1.5rem 0;border:0;border-top:1px solid var(--line)}
.package-markdown :deep(:not(pre)>code){padding:.1rem .25rem;border-radius:3px;background:var(--surface);font-size:.88em}
.package-markdown :deep(.readme-code){position:relative;margin:1rem 0;border:1px solid var(--line);border-radius:5px;background:var(--surface)}
.package-markdown :deep(.readme-code pre){max-width:100%;margin:0;padding:2.5rem .9rem .9rem;overflow:auto;font-size:.83rem;line-height:1.55;white-space:pre}
.package-markdown :deep(.readme-code code){font-size:1em}
.package-markdown :deep(.readme-code-copy){position:absolute;top:.45rem;right:.45rem;min-height:27px;padding:.2rem .5rem;border:1px solid var(--line);border-radius:3px;background:var(--canvas);color:var(--accent);font-size:.7rem;font-weight:650}
.package-markdown :deep(table){display:block;max-width:100%;margin:1rem 0;border-collapse:collapse;overflow-x:auto;font-size:.82rem}
.package-markdown :deep(:is(th,td)){padding:.45rem .6rem;border:1px solid var(--line);text-align:left}
.package-markdown :deep(img){display:block;max-width:100%;height:auto;margin:1rem 0}
.package-markdown :deep(.readme-unavailable-link){color:var(--muted)}
.package-panel{max-width:800px;min-width:0;padding-top:1.5rem}
.package-panel h2{margin:0;font-size:1.16rem;letter-spacing:-.02em}
.panel-intro{margin:.25rem 0 1.2rem;color:var(--muted);font-size:.86rem}
.version-list,.dependency-list{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}
.version-list li{display:flex;align-items:center;flex-wrap:wrap;gap:.45rem .8rem;min-height:56px;padding:.65rem 0;border-bottom:1px solid var(--line);font-size:.85rem}
.version-list li>a{font-weight:650}
.version-details{margin-left:auto;color:var(--muted);font-size:.78rem}
.dependency-list li{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr) auto;align-items:center;gap:.5rem 1rem;min-height:62px;padding:.65rem 0;border-bottom:1px solid var(--line);font-size:.84rem}
.dependency-list li>*{min-width:0;overflow-wrap:anywhere}
.dependency-list strong{font-weight:650}
.dependency-source{margin-left:.55rem;color:var(--muted);font-size:.72rem}
.dependency-list small{color:var(--muted);white-space:nowrap}
.dependency-target{color:var(--muted)}
.download-summary{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1rem;margin:1rem 0 1.8rem}
.download-summary div{display:flex;flex-direction:column;gap:.1rem}
.download-summary strong{font-size:1.24rem;line-height:1.25}
.download-summary span{color:var(--muted);font-size:.77rem}
.download-history h3{margin:0 0 .6rem;font-size:.86rem}
.download-bars{display:flex;align-items:end;gap:3px;height:125px;padding:.5rem 0 0;border-bottom:1px solid var(--line)}
.download-bars>div{flex:1;min-width:2px;background:var(--accent);opacity:.72}
.chart-axis{display:flex;justify-content:space-between;margin-top:.35rem;color:var(--muted);font-size:.72rem}
.lifecycle-form{display:grid;gap:.4rem;max-width:440px}
.lifecycle-form label{margin-top:.6rem;font-size:.82rem;font-weight:650}
.lifecycle-form :is(select,input){min-height:39px;border-radius:4px;font-size:.85rem}
.lifecycle-form button{justify-self:start;margin-top:.7rem}
.lifecycle-feedback{margin-top:.8rem;color:var(--accent);font-size:.83rem}
@media(max-width:850px){.overview-grid{grid-template-columns:minmax(0,1fr) minmax(210px,240px);gap:1.5rem}}
@media(max-width:700px){
  .overview-grid{display:flex;flex-direction:column;gap:1.5rem}
  .package-sidebar{order:-1;width:100%;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1.25rem}
  .package-sidebar section+section{margin:0}
  .readme-navigation{grid-column:1/-1;margin-top:0}
  .dependency-list li{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
  .dependency-list small{grid-column:1/-1}
}
@media(max-width:500px){
  .package-sidebar{display:block}
  .package-sidebar section+section,.readme-navigation{margin-top:1.3rem}
  .package-title-line h1{font-size:1.55rem}
  .package-tabs{margin-top:1.35rem}
  .package-tabs a{padding:.45rem .65rem}
  .download-summary{grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem}
  .version-details{width:100%;margin-left:0}
}
@media(max-width:360px){
  :global(body:has(.package-page) .header-inner){grid-template-columns:auto minmax(0,1fr) auto}
  :global(body:has(.package-page) .site-header nav){grid-column:1 / -1;grid-row:2;justify-self:start}
  :global(body:has(.package-page) .header-search){grid-row:3}
}
</style>
