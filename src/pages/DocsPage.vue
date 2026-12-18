<script setup lang="ts">
import { computed, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import pages from '../seo-pages.json'
import { setRouteSeoData } from '../seo'
const route = useRoute()
const topics: Record<string, { title: string; paragraphs: string[]; code?: string }> = {
  overview: { title: 'Use the Registry', paragraphs: [
    'Vix verifies signed Registry metadata and package content before native compilation. Git packages remain supported in the same dependency graph.',
    'Choose a topic to get started.' ] },
  install: { title: 'Install packages', paragraphs: [
    'Add a package from a native Vix project. With no version option, Vix selects the highest stable release and declares a compatible requirement. Commit vix.lock for reproducibility.',
    'Use --version exact=1.2.3 for an exact release. vix install --offline reuses previously verified content.' ],
    code: 'vix add publisher/package\nvix build\nvix install --offline' },
  library: { title: 'Create a native library', paragraphs: [
    'Define a native library target in vix.toml. Export it in vix.package.toml. Include a README and a license file when available.' ],
    code: 'format = 1\n[package]\nsource = "registry"\nregistry = "vix"\npublisher = "your-publisher"\nname = "your-library"\nversion = "1.0.0"\n[integration]\ntype = "native-vix"\ninclude-roots = ["include"]\n[[exports]]\nname = "core"\nproject-target = "your-library-core"' },
  publish: { title: 'Publish a package', paragraphs: [
    'Run vix publish from a project with a valid Registry package contract. For the official Registry, Vix prints a browser URL and short code. Sign in with GitHub, review the exact publisher, package, version and content digest, then explicitly approve or deny.',
    'Owners and maintainers may publish. An identical repeated publication is idempotent; a different artifact cannot replace an existing version.' ],
    code: 'vix publish' },
  versions: { title: 'Versions and locks', paragraphs: [
    'The Registry stores immutable version content. Vix verifies Ed25519 signed metadata and the canonical content digest. Compatible requirements may move to a newer compatible release when updated; exact requirements stay pinned.' ],
    code: 'vix add publisher/package --version exact=1.2.3\nvix update\nvix install --offline' },
  publishers: { title: 'Publishers and organizations', paragraphs: [
    'Package identities use publisher/package. Claim a personal publisher with your current GitHub login, or create an organization publisher in the dashboard.',
    'Owners manage roles. Maintainers may publish and create scoped tokens. Members may view membership. A GitHub name alone never grants ownership of an existing Registry publisher.' ] },
  ci: { title: 'CI publication tokens', paragraphs: [
    'Create a named, expiring token in the dashboard. Restrict it to a publisher or one package. Store its one-time value in a repository secret; CI never waits for browser authorization.',
    'This example uses a self-hosted GitHub Actions runner with a verified Vix installation. Add VIX_REGISTRY_TOKEN as a repository secret. A hosted runner must first install a trusted Vix distribution.' ],
    code: 'name: Publish package\non:\n  workflow_dispatch:\njobs:\n  publish:\n    runs-on: self-hosted\n    steps:\n      - uses: actions/checkout@v4\n      - name: Publish\n        env:\n          VIX_REGISTRY_TOKEN: ${' + '{ secrets.VIX_REGISTRY_TOKEN }}\n          CI: true\n        run: vix publish' },
  private: { title: 'Private Registries', paragraphs: [
    'Existing private Registry routing and token publication remain supported. Configure the HTTPS endpoint, authority ID and trusted Ed25519 public key in registries.toml. Configure publishing.toml with the endpoint and token environment variable.',
    'Set VIX_REGISTRY_CONFIG and VIX_PUBLISH_CONFIG to explicit configuration files when needed. Do not disable TLS or signature verification.' ],
    code: 'format = 1\n[registries.private]\nendpoint = "https://registry.internal.example"\ntoken_env = "PRIVATE_REGISTRY_TOKEN"' },
  statistics: { title: 'Download statistics', paragraphs: [
    'A download is counted after an attributed package-version artifact response completes successfully. Metadata requests, cache reuse, failures and incomplete transfers are excluded.',
    'Shared content digests are attributed only through a package-version URL. Legacy digest-only requests are not counted. Downloads do not represent unique people or installations.' ] }
}
const active = computed(() => topics[String(route.params.topic || 'overview')])
watchEffect(() => {
  const topic = String(route.params.topic || 'overview')
  const entry = (pages.docs as Record<string, { title: string; description: string }>)[topic]
  setRouteSeoData(route.path, entry
    ? { title: entry.title, description: entry.description, indexable: true }
    : { indexable: false })
})
</script>

<template>
  <section class="page-heading"><p class="eyebrow">Reference</p><h1>Documentation</h1><p>Supported workflows for native Vix projects.</p></section>
  <div class="docs-grid"><nav class="docs-nav" aria-label="Documentation topics"><RouterLink v-for="(entry, slug) in topics" :key="slug" :to="`/docs/${slug}`">{{ entry.title }}</RouterLink></nav>
    <article class="docs-content" v-if="active"><h2>{{ active.title }}</h2><p v-for="paragraph in active.paragraphs" :key="paragraph">{{ paragraph }}</p><pre v-if="active.code"><code>{{ active.code }}</code></pre></article>
    <article v-else class="docs-content"><h2>Topic not found</h2><RouterLink to="/docs">Documentation overview</RouterLink></article>
  </div>
</template>
