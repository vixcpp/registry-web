<script setup lang="ts">
import type { PackageSummary } from '../api'
import { formatDate } from '../api'
defineProps<{ packages: PackageSummary[] }>()
</script>

<template>
  <ul class="package-list">
    <li v-for="item in packages" :key="item.identity">
      <div>
        <RouterLink class="package-name" :to="`/${item.publisher}/${item.name}`">{{ item.identity }}</RouterLink>
        <p class="muted">{{ item.description || 'No description provided.' }}</p>
      </div>
      <div class="package-meta">
        <span>v{{ item.latest_version }}</span>
        <span>{{ item.downloads.toLocaleString() }} downloads</span>
        <span>{{ formatDate(item.published_at) }}</span>
      </div>
    </li>
  </ul>
</template>
