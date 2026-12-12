<script setup lang="ts">
import { ref, watchEffect } from 'vue'
import { API_ORIGIN, mutation } from './api'
import { account, refreshSession } from './session'

const theme = ref(localStorage.getItem('registry-theme') || 'auto')
watchEffect(() => {
  document.documentElement.dataset.theme = theme.value
  localStorage.setItem('registry-theme', theme.value)
})
const signIn = () => { window.location.assign(API_ORIGIN + '/auth/github/start') }
const logout = async () => {
  if (!account.value) return
  await mutation('/api/v1/logout', 'POST', {}, account.value.csrf_token)
  await refreshSession()
}
</script>

<template>
  <div class="app-shell">
    <header class="site-header">
      <div class="container header-inner">
        <RouterLink to="/" class="brand" aria-label="Vix Registry home"><span class="brand-mark">v/</span><span>Vix <strong>Registry</strong></span></RouterLink>
        <nav aria-label="Primary navigation">
          <RouterLink to="/packages">Packages</RouterLink>
          <RouterLink to="/docs">Docs</RouterLink>
          <RouterLink v-if="account" to="/dashboard">Dashboard</RouterLink>
        </nav>
        <div class="header-actions">
          <label class="theme-label">Theme <select v-model="theme" aria-label="Color theme"><option value="auto">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label>
          <button v-if="account" class="text-button" @click="logout">Sign out</button>
          <button v-else class="button small" @click="signIn">Sign in with GitHub</button>
        </div>
      </div>
    </header>
    <main id="main" class="container"><RouterView /></main>
    <footer class="site-footer"><div class="container footer-inner"><span>Vix Registry · Packages for C++</span><div><RouterLink to="/docs">Documentation</RouterLink><a href="https://github.com/vixcpp" target="_blank" rel="noopener noreferrer">GitHub</a></div></div></footer>
  </div>
</template>
