<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { api, type CatalogPage } from '../api'
import PackageList from '../components/PackageList.vue'
import { setRouteSeoData } from '../seo'

interface PublisherProfile { name: string; kind: string | null; description: string | null; created_at: number | null; packages: number; downloads: number; suspended: boolean }
const route = useRoute()
const profile = ref<PublisherProfile | null>(null)
const packages = ref<CatalogPage | null>(null)
const error = ref('')
const loading = ref(true)
let requestId = 0
watch(() => route.params.name, async () => {
  const current = ++requestId
  const path = route.path
  const name = encodeURIComponent(String(route.params.name))
  loading.value = true; error.value = ''; profile.value = null; packages.value = null
  setRouteSeoData(path, { indexable: false })
  try {
    const [loadedProfile, loadedPackages] = await Promise.all([
      api<PublisherProfile>(`/api/v1/catalog/publishers/${name}`),
      api<CatalogPage>(`/api/v1/catalog?publisher=${name}`)
    ])
    if (current !== requestId) return
    profile.value = loadedProfile; packages.value = loadedPackages
    setRouteSeoData(path, {
      title: `${loadedProfile.name} | Vix.cpp Registry`,
      description: loadedProfile.description ||
        `Explore packages published by ${loadedProfile.name} on the official Vix.cpp Registry.`,
      indexable: true,
    })
  } catch (cause) {
    if (current === requestId) error.value = cause instanceof Error ? cause.message : 'Publisher unavailable'
  } finally { if (current === requestId) loading.value = false }
}, { immediate: true })
</script>

<template>
  <p v-if="loading" role="status">Loading publisher…</p>
  <div v-else-if="error" class="notice error" role="alert">{{ error }}</div>
  <template v-else-if="profile && packages">
    <section class="page-heading"><p class="eyebrow">{{ profile.kind || 'Registry' }} publisher</p><h1>{{ profile.name }}</h1><p>{{ profile.description || 'No profile description provided.' }}</p><p class="muted">{{ profile.downloads.toLocaleString() }} completed downloads</p><p v-if="profile.suspended" class="notice warning">This publisher is suspended from new publication.</p></section>
    <section class="section"><div class="section-heading"><h2>Packages</h2><span class="muted">{{ packages.total }} published</span></div><PackageList v-if="packages.packages.length" :packages="packages.packages" /><p v-else class="empty-state">No packages have been published under this name.</p></section>
  </template>
</template>
