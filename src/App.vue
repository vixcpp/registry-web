<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch, watchEffect } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { API_ORIGIN, mutation } from './api'
import { account, refreshSession } from './session'

const route = useRoute()
const router = useRouter()
const headerSearch = ref('')
watch(() => [route.path, route.query.q], ([path, query]) => {
  if (path === '/packages') headerSearch.value = typeof query === 'string' ? query : ''
}, { immediate: true })
type Theme = 'auto' | 'light' | 'dark'
type Menu = 'theme' | 'profile'
const savedTheme = localStorage.getItem('registry-theme')
const theme = ref<Theme>(savedTheme === 'light' || savedTheme === 'dark' ? savedTheme : 'auto')
const open = ref<Menu | null>(null)
const themeTrigger = ref<HTMLButtonElement | null>(null)
const profileTrigger = ref<HTMLButtonElement | null>(null)
const headerActions = ref<HTMLElement | null>(null)
const authError = ref('')
const avatar = computed(() => {
  try {
    const url = new URL(account.value?.avatar_url || '')
    return url.protocol === 'https:' && url.hostname === 'avatars.githubusercontent.com' ? url.href : ''
  } catch { return '' }
})
const initials = computed(() => {
  const name = account.value?.display_name?.trim() || account.value?.login || ''
  return name.split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase()).join('') || 'V'
})
watchEffect(() => {
  document.documentElement.dataset.theme = theme.value
  localStorage.setItem('registry-theme', theme.value)
})
const signIn = () => { window.location.assign(API_ORIGIN + '/auth/github/start') }
function submitHeaderSearch() {
  const query = headerSearch.value.trim()
  if (query) void router.push({ path: '/packages', query: { q: query } })
}
const logout = async () => {
  if (!account.value) return
  closeMenu()
  authError.value = ''
  try {
    await mutation('/api/v1/logout', 'POST', {}, account.value.csrf_token)
    await refreshSession()
  } catch { authError.value = 'Sign out failed. Please try again.' }
}
function closeMenu(restoreFocus = false) {
  const current = open.value
  open.value = null
  if (restoreFocus && current) void nextTick(() => (current === 'theme' ? themeTrigger : profileTrigger).value?.focus())
}
function toggleMenu(menu: Menu) {
  if (open.value === menu) { closeMenu(); return }
  open.value = menu
  void nextTick(() => headerActions.value?.querySelector<HTMLElement>('[role="menu"] [role^="menuitem"]')?.focus())
}
function chooseTheme(value: Theme) {
  theme.value = value
  closeMenu(true)
}
function onMenuKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') { event.preventDefault(); closeMenu(true); return }
  if (event.key === 'Tab') { closeMenu(); return }
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
  const items = [...(event.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role^="menuitem"]')]
  if (!items.length) return
  event.preventDefault()
  const index = items.indexOf(document.activeElement as HTMLElement)
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
    : (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
  items[next].focus()
}
function onOutsidePointer(event: PointerEvent) {
  if (open.value && !headerActions.value?.contains(event.target as Node)) closeMenu()
}
watch(() => route.fullPath, () => closeMenu())
onMounted(() => document.addEventListener('pointerdown', onOutsidePointer))
onUnmounted(() => document.removeEventListener('pointerdown', onOutsidePointer))
</script>

<template>
  <div class="app-shell" :class="{ 'home-shell': route.path === '/' }">
    <header class="site-header">
      <div class="container header-inner">
        <RouterLink v-if="route.path !== '/'" to="/" class="brand" aria-label="Vix.cpp Registry home"><img src="/assets/vix-logo.svg" alt="" width="48" height="35" /></RouterLink>
        <form v-if="route.path !== '/'" class="header-search" role="search" @submit.prevent="submitHeaderSearch">
          <label class="sr-only" for="header-package-search">Search Registry packages</label>
          <input id="header-package-search" v-model="headerSearch" type="search" placeholder="Search packages" autocomplete="off" />
          <button type="submit" aria-label="Search packages" :disabled="!headerSearch.trim()"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3" /><path d="m16 16 5 5" /></svg></button>
        </form>
        <nav aria-label="Primary navigation">
          <RouterLink to="/packages">Browse packages</RouterLink>
          <RouterLink to="/docs">Docs</RouterLink>
        </nav>
        <div ref="headerActions" class="header-actions">
          <div class="header-menu-wrap">
            <button ref="themeTrigger" class="header-icon-button" type="button" aria-label="Color theme" title="Color theme" aria-haspopup="menu" :aria-expanded="open === 'theme'" @click="toggleMenu('theme')">
              <svg v-if="theme === 'dark'" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.3 15.7A8.5 8.5 0 0 1 8.3 3.7 8.5 8.5 0 1 0 20.3 15.7Z" /></svg>
              <svg v-else-if="theme === 'light'" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4" /></svg>
              <svg v-else viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="13" rx="2" /><path d="M8 21h8m-4-4v4" /></svg>
            </button>
            <div v-if="open === 'theme'" id="theme-menu" class="header-popover" role="menu" aria-label="Color theme" @keydown="onMenuKeydown">
              <button v-for="option in (['auto', 'light', 'dark'] as const)" :key="option" type="button" role="menuitemradio" :aria-checked="theme === option" @click="chooseTheme(option)">{{ option === 'auto' ? 'System' : option === 'light' ? 'Light' : 'Dark' }}<span v-if="theme === option" aria-hidden="true">✓</span></button>
            </div>
          </div>
          <div v-if="account" class="header-menu-wrap">
            <button ref="profileTrigger" class="header-avatar" type="button" :aria-label="'Account menu for ' + account.login" aria-haspopup="menu" :aria-expanded="open === 'profile'" @click="toggleMenu('profile')"><img v-if="avatar" :src="avatar" alt="" width="34" height="34" /><span v-else aria-hidden="true">{{ initials }}</span></button>
            <div v-if="open === 'profile'" id="profile-menu" class="header-popover" role="menu" aria-label="Account" @keydown="onMenuKeydown">
              <span class="header-menu-name">@{{ account.login }}</span>
              <RouterLink to="/dashboard" role="menuitem">Dashboard</RouterLink>
              <button type="button" role="menuitem" @click="logout">Sign out</button>
            </div>
          </div>
          <button v-else class="header-sign-in" type="button" @click="signIn">Sign in</button>
        </div>
      </div>
      <p v-if="authError" class="header-auth-error" role="alert">{{ authError }}</p>
    </header>
    <main id="main" class="container" :class="{ 'dashboard-main': route.path === '/dashboard' }"><RouterView /></main>
    <footer class="site-footer"><div class="container footer-inner"><span>Vix.cpp Registry · Packages for C++</span><div><RouterLink to="/docs">Documentation</RouterLink><a href="https://github.com/vixcpp" target="_blank" rel="noopener noreferrer">GitHub</a></div></div></footer>
  </div>
</template>
