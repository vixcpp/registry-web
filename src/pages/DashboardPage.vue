<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { API_ORIGIN, ApiError, api, formatDate, mutation, type AccessToken, type CatalogPage, type Invitation, type Publisher } from '../api'
import { account, refreshSession, sessionReady } from '../session'
import PackageList from '../components/PackageList.vue'

interface Member { id: number; github_id: number; login: string; role: string }
interface Session { id: string; created_at: number; expires_at: number; current: boolean }
interface AdminAccount { id: number; github_id: number; login: string; suspended: boolean; created_at: number }
interface AuditEvent { id: number; at: number; actor_id: number | null; action: string; subject: string }
interface HiddenPackage { publisher: string; package: string; reason: string; updated_at: number }

const publishers = ref<Publisher[]>([]), tokens = ref<AccessToken[]>([]), invitations = ref<Invitation[]>([])
const sessions = ref<Session[]>([]), members = ref<Member[]>([])
const packages = ref<CatalogPage | null>(null)
const adminAccounts = ref<AdminAccount[]>([]), audit = ref<AuditEvent[]>([])
const hiddenPackages = ref<HiddenPackage[]>([])
const activePublisher = ref('')
const loading = ref(false), busy = ref(false), error = ref(''), notice = ref(''), newToken = ref('')
const publisherName = ref(''), publisherKind = ref<'personal' | 'organization'>('personal')
const inviteGithubUsername = ref(''), inviteRole = ref('member')
const tokenName = ref(''), tokenPackage = ref(''), tokenDays = ref(30)
const adminPublisher = ref('')
const moderationPublisher = ref(''), moderationPackage = ref(''), moderationReason = ref('')
const publisherDescription = ref('')
const selected = computed(() => publishers.value.find(item => item.name === activePublisher.value))
const avatar = computed(() => {
  try { const url = new URL(account.value?.avatar_url || ''); return url.protocol === 'https:' && url.hostname === 'avatars.githubusercontent.com' ? url.href : '' }
  catch { return '' }
})

async function load() {
  if (!account.value) return
  loading.value = true; error.value = ''
  try {
    const [p, t, i, s] = await Promise.all([
      api<{ publishers: Publisher[] }>('/api/v1/publishers'),
      api<{ tokens: AccessToken[] }>('/api/v1/tokens'),
      api<{ invitations: Invitation[] }>('/api/v1/invitations'),
      api<{ sessions: Session[] }>('/api/v1/sessions')
    ])
    publishers.value = p.publishers; tokens.value = t.tokens; invitations.value = i.invitations; sessions.value = s.sessions
    if (!activePublisher.value && publishers.value.length) activePublisher.value = publishers.value[0].name
    if (account.value.administrator) {
      const [users, events, hidden] = await Promise.all([
        api<{ accounts: AdminAccount[] }>('/api/v1/admin/accounts'),
        api<{ events: AuditEvent[] }>('/api/v1/admin/audit'),
        api<{ packages: HiddenPackage[] }>('/api/v1/admin/packages')
      ])
      adminAccounts.value = users.accounts; audit.value = events.events; hiddenPackages.value = hidden.packages
    }
  } catch (cause) {
    if (cause instanceof ApiError && cause.status === 401) await refreshSession()
    error.value = cause instanceof Error ? cause.message : 'Dashboard unavailable'
  }
  finally { loading.value = false }
}
watch(activePublisher, async name => {
  if (!name) return
  publisherDescription.value = publishers.value.find(item => item.name === name)?.description || ''
  try {
    const [m, p] = await Promise.all([
      api<{ members: Member[] }>(`/api/v1/publishers/${encodeURIComponent(name)}/members`),
      api<CatalogPage>(`/api/v1/catalog?publisher=${encodeURIComponent(name)}`)
    ])
    members.value = m.members; packages.value = p
  } catch (cause) {
    if (cause instanceof ApiError && cause.status === 401) await refreshSession()
    error.value = cause instanceof Error ? cause.message : 'Publisher unavailable'
  }
})
watch(account, value => { if (value) void load() }, { immediate: true })
onMounted(() => { if (account.value) void load() })

async function action(task: () => Promise<unknown>, success: string) {
  if (!account.value) return
  busy.value = true; error.value = ''; notice.value = ''
  try { await task(); notice.value = success; await load() }
  catch (cause) {
    if (cause instanceof ApiError && cause.status === 401) await refreshSession()
    error.value = cause instanceof Error ? cause.message : 'Action failed'
  }
  finally { busy.value = false }
}
function createPublisher() {
  if (!account.value) return
  void action(() => mutation('/api/v1/publishers', 'POST',
    { name: publisherName.value.trim().toLowerCase(), kind: publisherKind.value }, account.value!.csrf_token),
    'Publisher created.')
}
function savePublisherProfile() {
  if (!account.value || !activePublisher.value) return
  void action(() => mutation(`/api/v1/publishers/${activePublisher.value}`, 'PUT',
    { description: publisherDescription.value }, account.value!.csrf_token), 'Publisher profile updated.')
}
async function invite() {
  if (!account.value || !activePublisher.value) return
  busy.value = true; error.value = ''; notice.value = ''
  try {
    const resolved = await mutation<{ github_username: string }>(
      `/api/v1/publishers/${activePublisher.value}/invitations`, 'POST',
      { github_username: inviteGithubUsername.value.trim(), role: inviteRole.value }, account.value.csrf_token)
    notice.value = `Invitation sent to @${resolved.github_username}.`
    inviteGithubUsername.value = ''
    await load()
  } catch (cause) {
    if (cause instanceof ApiError && cause.status === 401) await refreshSession()
    error.value = cause instanceof Error ? cause.message : 'Invitation failed'
  } finally { busy.value = false }
}
function setRole(member: Member, role: string) {
  if (!account.value) return
  void action(() => mutation(`/api/v1/publishers/${activePublisher.value}/members/${member.id}`,
    'PUT', { role }, account.value!.csrf_token), 'Membership updated.')
}
function removeMember(member: Member) {
  if (!account.value || !window.confirm(`Remove ${member.login} from ${activePublisher.value}?`)) return
  void action(() => mutation(`/api/v1/publishers/${activePublisher.value}/members/${member.id}`,
    'DELETE', undefined, account.value!.csrf_token), 'Member removed.')
}
function createToken() {
  if (!account.value) return
  busy.value = true; error.value = ''; newToken.value = ''
  void mutation<{ token: string }>('/api/v1/tokens', 'POST', {
    name: tokenName.value, publisher: activePublisher.value,
    package: tokenPackage.value || null, expires_in_days: tokenDays.value
  }, account.value.csrf_token).then(async result => {
    newToken.value = result.token; await load()
  }).catch(async cause => {
    if (cause instanceof ApiError && cause.status === 401) await refreshSession()
    error.value = cause instanceof Error ? cause.message : 'Token creation failed'
  })
    .finally(() => { busy.value = false })
}
function revokeToken(token: AccessToken) {
  if (!account.value || !window.confirm(`Revoke ${token.name}?`)) return
  void action(() => mutation(`/api/v1/tokens/${token.id}`, 'DELETE', undefined,
    account.value!.csrf_token), 'Token revoked.')
}
function revokeSession(session: Session) {
  if (!account.value || !window.confirm('Revoke this session?')) return
  void action(async () => {
    await mutation(`/api/v1/sessions/${session.id}`, 'DELETE', undefined, account.value!.csrf_token)
    if (session.current) await refreshSession()
  }, 'Session revoked.')
}
function suspendAccount(user: AdminAccount) {
  if (!account.value || !window.confirm(`${user.suspended ? 'Restore' : 'Suspend'} ${user.login}?`)) return
  void action(() => mutation(`/api/v1/admin/accounts/${user.id}/suspension`, 'PUT',
    { suspended: !user.suspended }, account.value!.csrf_token), 'Account status updated.')
}
function suspendPublisher(suspended: boolean) {
  if (!account.value || !window.confirm(`${suspended ? 'Suspend' : 'Restore'} ${adminPublisher.value}?`)) return
  void action(() => mutation(`/api/v1/admin/publishers/${encodeURIComponent(adminPublisher.value)}/suspension`,
    'PUT', { suspended }, account.value!.csrf_token), 'Publisher status updated.')
}
function setVisibility(publisher: string, packageName: string, hidden: boolean, reason: string) {
  if (!account.value || !window.confirm(`${hidden ? 'Hide' : 'Restore'} ${publisher}/${packageName} in discovery?`)) return
  void action(() => mutation(`/api/v1/admin/packages/${encodeURIComponent(publisher)}/${encodeURIComponent(packageName)}/visibility`,
    'PUT', { hidden, reason }, account.value!.csrf_token), 'Package discovery status updated.')
}
</script>

<template>
  <section class="page-heading"><p class="eyebrow">Your workspace</p><h1>Dashboard</h1><p>Manage publishers, package access and account sessions.</p></section>
  <p v-if="!sessionReady || loading" role="status">Loading account…</p>
  <div v-if="sessionReady && !account" class="notice"><p>Sign in with GitHub to manage packages.</p><a class="button" :href="API_ORIGIN + '/auth/github/start'">Sign in with GitHub</a></div>
  <template v-if="account">
    <div v-if="error" class="notice error" role="alert">{{ error }}</div><div v-if="notice" class="notice success" role="status">{{ notice }}</div>
    <section class="section account-overview"><div><p class="eyebrow">Account</p><h2>{{ account.display_name || account.login }}</h2><p class="muted">@{{ account.login }}</p></div><img v-if="avatar" :src="avatar" alt="" width="56" height="56" /></section>
    <div class="dashboard-grid">
      <div>
        <section class="section"><div class="section-heading"><h2>Publishers</h2><span class="muted">{{ publishers.length }}</span></div>
          <div class="publisher-tabs"><button v-for="publisher in publishers" :key="publisher.name" :class="{ active: publisher.name === activePublisher }" @click="activePublisher = publisher.name">{{ publisher.name }} <small>{{ publisher.role }}</small></button></div>
          <form class="stacked-form" @submit.prevent="createPublisher"><h3>Create a publisher</h3><label>Name <input v-model="publisherName" required maxlength="64" placeholder="publisher-name" /></label><label>Type <select v-model="publisherKind"><option value="personal">Personal (must match GitHub login)</option><option value="organization">Organization</option></select></label><button class="button" :disabled="busy">Create publisher</button></form>
        </section>
        <section v-if="selected" class="section"><h2>{{ selected.name }} packages</h2><PackageList v-if="packages?.packages.length" :packages="packages.packages" /><p v-else class="muted">No published packages.</p><RouterLink :to="`/publishers/${selected.name}`">View public profile →</RouterLink><form v-if="selected.role === 'owner'" class="stacked-form" @submit.prevent="savePublisherProfile"><label>Public description <textarea v-model="publisherDescription" maxlength="2000" rows="3" placeholder="Describe this publisher"></textarea></label><button class="button" :disabled="busy">Save profile</button></form></section>
        <section v-if="selected" class="section"><h2>Members</h2><ul class="simple-list"><li v-for="member in members" :key="member.id"><span>{{ member.login }} <small class="muted">{{ member.role }}</small></span><div v-if="selected.role === 'owner'"><select :value="member.role" :aria-label="`Role for ${member.login}`" @change="setRole(member, ($event.target as HTMLSelectElement).value)"><option value="owner">Owner</option><option value="maintainer">Maintainer</option><option value="member">Member</option></select> <button class="text-button" @click="removeMember(member)">Remove</button></div></li></ul>
          <form v-if="selected.role === 'owner'" class="stacked-form" @submit.prevent="invite"><h3>Invite a member</h3><label>GitHub username <input v-model="inviteGithubUsername" required maxlength="39" autocomplete="off" placeholder="username" /></label><label>Role <select v-model="inviteRole"><option value="member">Member</option><option value="maintainer">Maintainer</option></select></label><button class="button" :disabled="busy">Send invitation</button></form>
        </section>
        <section class="section"><h2>Invitations</h2><ul v-if="invitations.length" class="simple-list"><li v-for="invitation in invitations" :key="invitation.id"><span>{{ invitation.publisher }} · {{ invitation.role }}</span><button class="button small" :disabled="busy" @click="action(() => mutation(`/api/v1/invitations/${invitation.id}/accept`, 'POST', {}, account!.csrf_token), 'Invitation accepted.')">Accept</button></li></ul><p v-else class="muted">No pending invitations.</p></section>
      </div>
      <div>
        <section class="section"><h2>Access tokens</h2><p class="muted">Use scoped tokens for CI. A new token is shown only once.</p><div v-if="newToken" class="notice warning"><strong>Copy this token now.</strong><code class="digest">{{ newToken }}</code><button class="text-button" @click="newToken = ''">Dismiss</button></div>
          <form v-if="activePublisher" class="stacked-form" @submit.prevent="createToken"><label>Token name <input v-model="tokenName" required maxlength="80" placeholder="CI publication" /></label><label>Package restriction (optional) <input v-model="tokenPackage" placeholder="package-name" /></label><label>Expires in days <input v-model.number="tokenDays" type="number" min="1" max="90" required /></label><button class="button" :disabled="busy">Create token for {{ activePublisher }}</button></form>
          <ul class="simple-list"><li v-for="token in tokens" :key="token.id"><span><strong>{{ token.name }}</strong><small class="muted">{{ token.publisher }}{{ token.package ? '/' + token.package : '' }} · expires {{ formatDate(token.expires_at) }} · {{ token.revoked ? 'revoked' : 'active' }}</small></span><button v-if="!token.revoked" class="text-button" @click="revokeToken(token)">Revoke</button></li></ul>
        </section>
        <section class="section"><h2>Sessions</h2><ul class="simple-list"><li v-for="session in sessions" :key="session.id"><span>{{ session.current ? 'This browser' : 'Other session' }}<small class="muted">Started {{ formatDate(session.created_at) }} · expires {{ formatDate(session.expires_at) }}</small></span><button class="text-button" @click="revokeSession(session)">Revoke</button></li></ul></section>
      </div>
    </div>
    <section v-if="account.administrator" class="section"><p class="eyebrow">Restricted</p><h2>Administration</h2><div class="dashboard-grid"><div><h3>Accounts</h3><ul class="simple-list"><li v-for="user in adminAccounts" :key="user.id"><span>{{ user.login }} <small class="muted">{{ user.suspended ? 'suspended' : 'active' }}</small></span><button class="text-button" :disabled="user.id === account.id" @click="suspendAccount(user)">{{ user.suspended ? 'Restore' : 'Suspend' }}</button></li></ul></div><div><h3>Publisher status</h3><form class="stacked-form" @submit.prevent><label>Publisher name <input v-model="adminPublisher" required /></label><div class="action-row"><button class="button secondary" :disabled="!adminPublisher" @click="suspendPublisher(true)">Suspend</button><button class="button secondary" :disabled="!adminPublisher" @click="suspendPublisher(false)">Restore</button></div></form><h3>Recent audit</h3><ul class="simple-list"><li v-for="event in audit" :key="event.id"><span>{{ event.action }} · {{ event.subject }}<small class="muted">{{ formatDate(event.at) }}</small></span></li></ul></div></div><div class="section"><h3>Package discovery moderation</h3><p class="muted">Hiding removes a package from public discovery. Signed versions and digest URLs remain immutable and accessible for existing locks.</p><form class="stacked-form" @submit.prevent="setVisibility(moderationPublisher, moderationPackage, true, moderationReason)"><label>Publisher <input v-model="moderationPublisher" required /></label><label>Package <input v-model="moderationPackage" required /></label><label>Reason <input v-model="moderationReason" required maxlength="500" /></label><button class="button" :disabled="busy">Hide package</button></form><ul class="simple-list"><li v-for="item in hiddenPackages" :key="item.publisher + '/' + item.package"><span>{{ item.publisher }}/{{ item.package }}<small class="muted">{{ item.reason }}</small></span><button class="text-button" @click="setVisibility(item.publisher, item.package, false, '')">Restore</button></li></ul></div></section>
  </template>
</template>
