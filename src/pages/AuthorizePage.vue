<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { API_ORIGIN, api, mutation, type PendingAuthorization } from '../api'
import { account, sessionReady } from '../session'

const route = useRoute()
const code = ref('')
const pending = ref<PendingAuthorization | null>(null)
const loading = ref(false)
const message = ref('')
const error = ref('')
watch([() => route.query.code, account, sessionReady], async () => {
  code.value = String(route.query.code || '').toUpperCase().trim()
  if (!sessionReady.value || !account.value || !code.value) return
  loading.value = true; error.value = ''; pending.value = null
  try { pending.value = await api<PendingAuthorization>('/api/v1/authorizations/' + encodeURIComponent(code.value)) }
  catch (cause) { error.value = cause instanceof Error ? cause.message : 'Authorization unavailable' }
  finally { loading.value = false }
}, { immediate: true })
function signIn() {
  window.location.assign(API_ORIGIN + '/auth/github/start?authorization_code=' + encodeURIComponent(code.value))
}
async function decide(action: 'approve' | 'deny') {
  if (!account.value || !pending.value) return
  loading.value = true; error.value = ''
  try {
    await mutation('/api/v1/authorizations/' + encodeURIComponent(code.value) + '/' + action,
                   'POST', {}, account.value.csrf_token)
    message.value = action === 'approve' ? 'Publication authorized. Return to your terminal.' : 'Publication denied.'
    pending.value = null
  } catch (cause) { error.value = cause instanceof Error ? cause.message : 'Request failed' }
  finally { loading.value = false }
}
</script>

<template>
  <section class="page-heading"><p class="eyebrow">CLI authorization</p><h1>Authorize a publication</h1><p>Review the exact package and version before allowing the terminal to publish.</p></section>
  <div class="narrow-content">
    <form class="field-row" @submit.prevent="$router.push({ path: '/authorize', query: { code } })"><label for="user-code">Code shown by Vix</label><div class="inline-form"><input id="user-code" v-model="code" maxlength="11" placeholder="ABCD-123456" required /><button class="button" type="submit">Review</button></div></form>
    <p v-if="!sessionReady || loading" role="status">Checking authorization…</p>
    <div v-if="error" class="notice error" role="alert">{{ error }}</div>
    <div v-if="message" class="notice success" role="status">{{ message }}</div>
    <div v-if="sessionReady && !account" class="notice"><p>Sign in with GitHub to review this request.</p><button class="button" :disabled="code.length !== 11" @click="signIn">Sign in with GitHub</button></div>
    <section v-if="pending && account" class="authorization-card">
      <h2>{{ pending.publisher }}/{{ pending.package }}</h2>
      <dl><dt>Version</dt><dd>{{ pending.version }}</dd><dt>Content digest</dt><dd><code class="digest">{{ pending.content_id }}</code></dd><dt>Requested action</dt><dd>Publish this exact package content</dd><dt>Status</dt><dd>{{ pending.status }}</dd></dl>
      <div v-if="pending.status === 'pending'" class="action-row"><button class="button" :disabled="loading" @click="decide('approve')">Approve publication</button><button class="button secondary" :disabled="loading" @click="decide('deny')">Deny</button></div>
      <p v-else class="muted">This request has already been decided.</p>
    </section>
  </div>
</template>
