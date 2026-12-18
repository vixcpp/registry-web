<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { API_ORIGIN, ApiError, api, formatDate, mutation, type AccessToken, type CatalogPage, type Invitation, type Publisher } from '../api'
import { account, refreshSession, sessionReady } from '../session'
import PackageList from '../components/PackageList.vue'
import StyledSelect from '../components/dashboard/StyledSelect.vue'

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
const busy = ref(false), error = ref(''), notice = ref(''), newToken = ref('')
const actionErrorTarget = ref('')
const publisherName = ref(''), publisherKind = ref<'personal' | 'organization'>('personal')
const publisherFormError = ref(''), inviteError = ref('')
const showCreatePublisher = ref(false), showInvite = ref(false)
const publisherTypeOptions = [
  { value: 'personal', label: 'Personal', description: 'Uses your GitHub identity' },
  { value: 'organization', label: 'Organization', description: 'Managed by authorized members' }
]
const inviteRoleOptions = [{ value: 'member', label: 'Member' }, { value: 'maintainer', label: 'Maintainer' }]
const memberRoleOptions = [{ value: 'owner', label: 'Owner' }, ...inviteRoleOptions]
const normalizedPublisherName = computed(() => publisherName.value.trim().toLowerCase())
const publisherNameMismatch = computed(() => publisherKind.value === 'personal' && !!normalizedPublisherName.value && normalizedPublisherName.value !== account.value?.login.toLowerCase())
const publisherNameValid = computed(() => !!normalizedPublisherName.value && !publisherNameMismatch.value)
const inviteGithubUsername = ref(''), inviteRole = ref('member')
const tokenName = ref(''), tokenPackage = ref(''), tokenDays = ref(30)
const adminPublisher = ref('')
const moderationPublisher = ref(''), moderationPackage = ref(''), moderationReason = ref('')
const publisherDescription = ref('')
const descriptionDrafts = ref<Record<string, string>>({})
type Tab = 'profile' | 'publishers' | 'invitations' | 'tokens' | 'sessions' | 'administration'
const route = useRoute(), router = useRouter()
const tabs = computed<{ id: Tab; label: string }[]>(() => [
  { id: 'profile', label: 'Profile' }, { id: 'publishers', label: 'Publishers' },
  { id: 'invitations', label: 'Invitations' }, { id: 'tokens', label: 'Tokens' },
  { id: 'sessions', label: 'Sessions' },
  ...(account.value?.administrator ? [{ id: 'administration' as Tab, label: 'Administration' }] : [])
])
const activeTab = computed<Tab>(() => {
  const requested = route.query.tab
  return tabs.value.find(tab => tab.id === requested)?.id || 'profile'
})
const loadedTabs = ref<Partial<Record<Tab, boolean>>>({})
const loadingTabs = ref<Partial<Record<Tab, boolean>>>({}), publisherLoading = ref(false)
const tabLoading = computed(() => !!loadingTabs.value[activeTab.value])
const publisherError = ref('')
let accountGeneration = 0, publisherGeneration = 0
function switchTab(tab: Tab) { return tab !== activeTab.value ? router.push({ path: '/dashboard', query: tab === 'profile' ? {} : { tab } }) : Promise.resolve() }
async function tabKeydown(event: KeyboardEvent) {
  const index = tabs.value.findIndex(tab => tab.id === activeTab.value)
  let target = index
  if (event.key === 'ArrowRight') target = (index + 1) % tabs.value.length
  else if (event.key === 'ArrowLeft') target = (index - 1 + tabs.value.length) % tabs.value.length
  else if (event.key === 'Home') target = 0
  else if (event.key === 'End') target = tabs.value.length - 1
  else return
  event.preventDefault(); await switchTab(tabs.value[target].id)
  await nextTick()
  document.getElementById(`dashboard-tab-${tabs.value[target].id}`)?.focus()
}
const selected = computed(() => publishers.value.find(item => item.name === activePublisher.value))
const publisherOptions = computed(() => publishers.value.map(item => ({ value: item.name, label: item.name })))
const ownerCount = computed(() => members.value.filter(member => member.role === 'owner').length)
function isLastOwner(member: Member) { return member.role === 'owner' && ownerCount.value <= 1 }
function toggleCreatePublisher() {
  showCreatePublisher.value = !showCreatePublisher.value
  publisherFormError.value = ''
  void nextTick(() => document.getElementById(showCreatePublisher.value ? 'publisher-name' : 'publisher-create-trigger')?.focus())
}
function toggleInvite() {
  showInvite.value = !showInvite.value
  inviteError.value = ''
  void nextTick(() => document.getElementById(showInvite.value ? 'invite-username' : 'publisher-invite-trigger')?.focus())
}
const tokenPublisherOptions = computed(() => publishers.value.map(item => ({ value: item.name, label: item.name })))
const avatar = computed(() => {
  try { const url = new URL(account.value?.avatar_url || ''); return url.protocol === 'https:' && url.hostname === 'avatars.githubusercontent.com' ? url.href : '' }
  catch { return '' }
})

async function loadPublishers(force = false) {
  if (!account.value) return
  if (loadedTabs.value.publishers && !force) return
  const generation = accountGeneration
  const result = await api<{ publishers: Publisher[] }>('/api/v1/publishers')
  if (generation !== accountGeneration) return
  publishers.value = result.publishers
  if (!result.publishers.some(item => item.name === activePublisher.value)) activePublisher.value = result.publishers[0]?.name || ''
  loadedTabs.value.publishers = true
}
async function loadTab(tab: Tab, force = false) {
  if (!account.value || tab === 'profile' || (loadedTabs.value[tab] && !force) || loadingTabs.value[tab]) return
  const generation = accountGeneration
  loadedTabs.value[tab] = false
  loadingTabs.value[tab] = true; error.value = ''
  try {
    if (tab === 'publishers') await loadPublishers(force)
    if (tab === 'tokens') {
      await loadPublishers()
      const result = await api<{ tokens: AccessToken[] }>('/api/v1/tokens')
      if (generation === accountGeneration) tokens.value = result.tokens
    }
    if (tab === 'invitations') {
      const result = await api<{ invitations: Invitation[] }>('/api/v1/invitations')
      if (generation === accountGeneration) invitations.value = result.invitations
    }
    if (tab === 'sessions') {
      const result = await api<{ sessions: Session[] }>('/api/v1/sessions')
      if (generation === accountGeneration) sessions.value = result.sessions
    }
    if (tab === 'administration' && account.value.administrator) {
      const [users, events, hidden] = await Promise.all([
        api<{ accounts: AdminAccount[] }>('/api/v1/admin/accounts'),
        api<{ events: AuditEvent[] }>('/api/v1/admin/audit'),
        api<{ packages: HiddenPackage[] }>('/api/v1/admin/packages')
      ])
      if (generation === accountGeneration) {
        adminAccounts.value = users.accounts; audit.value = events.events; hiddenPackages.value = hidden.packages
      }
    }
    if (generation === accountGeneration) loadedTabs.value[tab] = true
  } catch (cause) {
    if (cause instanceof ApiError && cause.status === 401) await refreshSession()
    if (generation === accountGeneration && tab === activeTab.value) error.value = cause instanceof Error ? cause.message : 'Dashboard unavailable'
  } finally { if (generation === accountGeneration) loadingTabs.value[tab] = false }
}
async function loadPublisher(name: string) {
  const generation = ++publisherGeneration, accountAtStart = accountGeneration
  members.value = []; packages.value = null; publisherError.value = ''
  publisherDescription.value = descriptionDrafts.value[name] ?? publishers.value.find(item => item.name === name)?.description ?? ''
  if (!name || !account.value || activeTab.value !== 'publishers') return
  publisherLoading.value = true
  try {
    const [m, p] = await Promise.all([
      api<{ members: Member[] }>(`/api/v1/publishers/${encodeURIComponent(name)}/members`),
      api<CatalogPage>(`/api/v1/catalog?publisher=${encodeURIComponent(name)}`)
    ])
    if (generation === publisherGeneration && accountAtStart === accountGeneration) { members.value = m.members; packages.value = p }
  } catch (cause) {
    if (cause instanceof ApiError && cause.status === 401) await refreshSession()
    if (generation === publisherGeneration && accountAtStart === accountGeneration) publisherError.value = cause instanceof Error ? cause.message : 'Publisher unavailable'
  } finally { if (generation === publisherGeneration && accountAtStart === accountGeneration) publisherLoading.value = false }
}
watch(() => account.value?.id, () => {
  accountGeneration++; publisherGeneration++
  loadedTabs.value = {}; loadingTabs.value = {}; publisherLoading.value = false
  publishers.value = []; activePublisher.value = ''; tokens.value = []; invitations.value = []; sessions.value = []
  members.value = []; packages.value = null; adminAccounts.value = []; audit.value = []; hiddenPackages.value = []
  newToken.value = ''; error.value = ''; notice.value = ''; publisherError.value = ''; actionErrorTarget.value = ''
  publisherFormError.value = ''; inviteError.value = ''
  showCreatePublisher.value = false; showInvite.value = false
  descriptionDrafts.value = {}; publisherDescription.value = ''
  publisherName.value = ''; publisherKind.value = 'personal'; inviteGithubUsername.value = ''; inviteRole.value = 'member'
  tokenName.value = ''; tokenPackage.value = ''; tokenDays.value = 30
  adminPublisher.value = ''; moderationPublisher.value = ''; moderationPackage.value = ''; moderationReason.value = ''
  void loadTab(activeTab.value)
}, { immediate: true })
watch(publisherDescription, value => { if (activePublisher.value) descriptionDrafts.value[activePublisher.value] = value })
watch([publisherName, publisherKind], () => { publisherFormError.value = '' })
watch([inviteGithubUsername, inviteRole], () => { inviteError.value = '' })
watch(activeTab, tab => {
  error.value = ''; notice.value = ''; actionErrorTarget.value = ''
  void loadTab(tab)
  if (tab === 'publishers' && activePublisher.value) void loadPublisher(activePublisher.value)
}, { immediate: true })
watch([activeTab, () => account.value?.id, sessionReady], () => {
  void nextTick(() => document.getElementById(`dashboard-tab-${activeTab.value}`)?.scrollIntoView({ block: 'nearest', inline: 'center' }))
}, { immediate: true })
watch(activePublisher, name => {
  showInvite.value = false; inviteGithubUsername.value = ''; inviteError.value = ''
  if (activeTab.value === 'publishers') void loadPublisher(name)
})

async function action(task: () => Promise<unknown>, success: string, target = ''): Promise<boolean> {
  if (!account.value || busy.value) return false
  const generation = accountGeneration, tab = activeTab.value
  busy.value = true; error.value = ''; notice.value = ''; actionErrorTarget.value = ''
  try {
    await task()
    if (generation !== accountGeneration) return false
    if (tab === 'invitations') loadedTabs.value.publishers = false
    await loadTab(tab, true)
    if (tab === 'publishers' && activePublisher.value) await loadPublisher(activePublisher.value)
    if (tab === activeTab.value) notice.value = success
    return true
  }
  catch (cause) {
    if (cause instanceof ApiError && cause.status === 401) await refreshSession()
    if (generation === accountGeneration && tab === activeTab.value) {
      error.value = cause instanceof Error ? cause.message : 'Action failed'
      actionErrorTarget.value = target
    }
    return false
  }
  finally { busy.value = false }
}
async function createPublisher() {
  if (!account.value || !publisherNameValid.value || busy.value) return
  const name = normalizedPublisherName.value
  const created = await action(() => mutation('/api/v1/publishers', 'POST',
    { name, kind: publisherKind.value }, account.value!.csrf_token), 'Publisher created.')
  if (created) {
    publisherName.value = ''; activePublisher.value = name; showCreatePublisher.value = false
    await nextTick(); document.getElementById('publisher-create-trigger')?.focus()
  }
  else if (account.value && error.value) { publisherFormError.value = error.value; error.value = '' }
}
function savePublisherProfile() {
  if (!account.value || !activePublisher.value || busy.value) return
  void action(() => mutation(`/api/v1/publishers/${activePublisher.value}`, 'PUT',
    { description: publisherDescription.value }, account.value!.csrf_token), 'Publisher profile updated.', 'publisher-profile')
}
async function invite() {
  if (!account.value || !activePublisher.value || selected.value?.kind !== 'organization' || selected.value.role !== 'owner' || busy.value) return
  let sent = false
  busy.value = true; error.value = ''; inviteError.value = ''; notice.value = ''
  try {
    const resolved = await mutation<{ github_username: string }>(
      `/api/v1/publishers/${activePublisher.value}/invitations`, 'POST',
      { github_username: inviteGithubUsername.value.trim(), role: inviteRole.value }, account.value.csrf_token)
    notice.value = `Invitation sent to @${resolved.github_username}.`
    inviteGithubUsername.value = ''
    await loadTab('publishers', true)
    if (activePublisher.value) await loadPublisher(activePublisher.value)
    showInvite.value = false
    sent = true
  } catch (cause) {
    if (cause instanceof ApiError && cause.status === 401) await refreshSession()
    inviteError.value = cause instanceof Error ? cause.message : 'Invitation failed'
  } finally {
    busy.value = false
    if (sent) { await nextTick(); document.getElementById('publisher-invite-trigger')?.focus() }
  }
}
function setRole(member: Member, role: string) {
  if (!account.value || busy.value || (isLastOwner(member) && role !== 'owner')) return
  void action(() => mutation(`/api/v1/publishers/${activePublisher.value}/members/${member.id}`,
    'PUT', { role }, account.value!.csrf_token), 'Membership updated.', 'members')
}
function removeMember(member: Member) {
  if (!account.value || busy.value || isLastOwner(member) || !window.confirm(`Remove ${member.login} from ${activePublisher.value}?`)) return
  void action(() => mutation(`/api/v1/publishers/${activePublisher.value}/members/${member.id}`,
    'DELETE', undefined, account.value!.csrf_token), 'Member removed.', 'members')
}
function createToken() {
  if (!account.value || busy.value) return
  const generation = accountGeneration
  busy.value = true; error.value = ''; newToken.value = ''
  void mutation<{ token: string }>('/api/v1/tokens', 'POST', {
    name: tokenName.value, publisher: activePublisher.value,
    package: tokenPackage.value || null, expires_in_days: tokenDays.value
  }, account.value.csrf_token).then(async result => {
    if (generation === accountGeneration) { newToken.value = result.token; await loadTab('tokens', true) }
  }).catch(async cause => {
    if (cause instanceof ApiError && cause.status === 401) await refreshSession()
    if (generation === accountGeneration) { error.value = cause instanceof Error ? cause.message : 'Token creation failed'; actionErrorTarget.value = 'token-create' }
  })
    .finally(() => { busy.value = false })
}
function revokeToken(token: AccessToken) {
  if (!account.value || busy.value || !window.confirm(`Revoke ${token.name}?`)) return
  void action(() => mutation(`/api/v1/tokens/${token.id}`, 'DELETE', undefined,
    account.value!.csrf_token), 'Token revoked.', 'tokens-list')
}
function revokeSession(session: Session) {
  if (!account.value || busy.value || !window.confirm('Revoke this session?')) return
  void action(async () => {
    await mutation(`/api/v1/sessions/${session.id}`, 'DELETE', undefined, account.value!.csrf_token)
    if (session.current) await refreshSession()
  }, 'Session revoked.', 'sessions-list')
}
function suspendAccount(user: AdminAccount) {
  if (!account.value || busy.value || !window.confirm(`${user.suspended ? 'Restore' : 'Suspend'} ${user.login}?`)) return
  void action(() => mutation(`/api/v1/admin/accounts/${user.id}/suspension`, 'PUT',
    { suspended: !user.suspended }, account.value!.csrf_token), 'Account status updated.', 'admin-accounts')
}
function suspendPublisher(suspended: boolean) {
  if (!account.value || busy.value || !window.confirm(`${suspended ? 'Suspend' : 'Restore'} ${adminPublisher.value}?`)) return
  void action(() => mutation(`/api/v1/admin/publishers/${encodeURIComponent(adminPublisher.value)}/suspension`,
    'PUT', { suspended }, account.value!.csrf_token), 'Publisher status updated.', 'admin-publisher')
}
function setVisibility(publisher: string, packageName: string, hidden: boolean, reason: string) {
  if (!account.value || busy.value || !window.confirm(`${hidden ? 'Hide' : 'Restore'} ${publisher}/${packageName} in discovery?`)) return
  void action(() => mutation(`/api/v1/admin/packages/${encodeURIComponent(publisher)}/${encodeURIComponent(packageName)}/visibility`,
    'PUT', { hidden, reason }, account.value!.csrf_token), 'Package discovery status updated.', 'admin-moderation')
}
</script>

<template>
  <div class="account-page">
    <p v-if="!sessionReady" class="account-status" role="status">Loading account…</p>
    <div v-else-if="!account" class="signed-out">
      <p class="eyebrow">Account</p>
      <h1>Manage your Registry account</h1>
      <p>Sign in with GitHub to manage publishers, access tokens, and sessions.</p>
      <a class="button" :href="API_ORIGIN + '/auth/github/start'">Sign in with GitHub</a>
    </div>
    <div v-else class="account-layout">
      <aside class="account-identity" aria-label="Account identity">
        <img v-if="avatar" class="account-avatar" :src="avatar" alt="" width="184" height="184" />
        <div v-else class="account-avatar avatar-fallback" aria-hidden="true">{{ (account.display_name || account.login).slice(0, 2).toUpperCase() }}</div>
        <h1>{{ account.display_name || account.login }}</h1>
        <p class="identity-login">@{{ account.login }}</p>
        <a class="github-link" :href="`https://github.com/${encodeURIComponent(account.login)}`" target="_blank" rel="noopener noreferrer">View on GitHub <span aria-hidden="true">↗</span></a>
      </aside>

      <div class="account-management">
        <nav class="account-tabs" role="tablist" aria-label="Account sections" @keydown="tabKeydown">
          <button v-for="tab in tabs" :id="`dashboard-tab-${tab.id}`" :key="tab.id" type="button" role="tab"
            :aria-selected="activeTab === tab.id" :aria-controls="`dashboard-panel-${tab.id}`"
            :tabindex="activeTab === tab.id ? 0 : -1" :class="{ active: activeTab === tab.id }"
            @click="switchTab(tab.id)">{{ tab.label }}</button>
        </nav>
        <div v-for="tab in tabs" v-show="activeTab === tab.id" :id="`dashboard-panel-${tab.id}`" :key="tab.id" class="account-panel" role="tabpanel" :aria-labelledby="`dashboard-tab-${tab.id}`" tabindex="0">
          <template v-if="activeTab === tab.id">
          <p v-if="tabLoading" class="account-status" role="status">Loading {{ activeTab }}…</p>
          <div v-if="error && !actionErrorTarget" class="notice error" role="alert">{{ error }} <button class="text-button" type="button" @click="loadTab(activeTab, true)">Retry</button></div>
          <div v-if="notice" class="notice success" role="status">{{ notice }}</div>

          <section v-if="activeTab === 'profile'" class="tab-section">
            <h2>Profile</h2>
            <p class="section-lead">Your Registry identity uses GitHub sign-in. Manage publishers and account access in the other tabs.</p>
            <p v-if="account.administrator" class="account-role">Registry administrator</p>
          </section>

          <section v-if="activeTab === 'publishers'" class="tab-section">
            <div class="publisher-section-heading">
              <div><h2>Publishers</h2><p class="section-lead">Manage your packages and the people who work on them.</p></div>
              <button id="publisher-create-trigger" class="button secondary" type="button" :disabled="tabLoading || busy"
                aria-controls="publisher-create-panel" :aria-expanded="showCreatePublisher" @click="toggleCreatePublisher">
                <span v-if="!showCreatePublisher" aria-hidden="true">+</span> {{ showCreatePublisher ? 'Cancel' : 'New publisher' }}
              </button>
            </div>
            <template v-if="loadedTabs.publishers">
              <div v-if="!publishers.length && !showCreatePublisher" class="publisher-empty">
                <h3>No publishers yet</h3><p>Use <strong>New publisher</strong> to create your first publisher.</p>
              </div>
              <div v-show="showCreatePublisher" id="publisher-create-panel" class="create-publisher" role="region" aria-label="Create a publisher">
                <h3>Create a publisher</h3><p class="group-lead">Choose a name for the packages you publish.</p>
                <form class="stacked-form" @submit.prevent="createPublisher">
                  <div class="form-field"><label for="publisher-name">Name</label>
                    <input id="publisher-name" v-model="publisherName" required maxlength="64" placeholder="publisher-name"
                      :aria-invalid="publisherNameMismatch || !!publisherFormError" aria-describedby="publisher-name-help" />
                    <p id="publisher-name-help" :class="publisherNameMismatch ? 'field-error' : 'field-help'" :role="publisherNameMismatch ? 'alert' : undefined">{{ publisherKind === 'personal' ? `Personal publisher names must match your GitHub username (@${account.login}). Names are saved in lowercase.` : 'Publisher names are saved in lowercase.' }}</p>
                  </div>
                  <div class="form-field"><label for="publisher-type">Type</label>
                    <StyledSelect id="publisher-type" aria-label="Publisher type" :model-value="publisherKind" :options="publisherTypeOptions" :disabled="busy"
                      @update:model-value="value => publisherKind = value as 'personal' | 'organization'" />
                  </div>
                  <p v-if="publisherFormError" class="field-error" role="alert">{{ publisherFormError }}</p>
                  <button class="button" :disabled="busy || !publisherNameValid">{{ busy ? 'Creating…' : 'Create publisher' }}</button>
                </form>
              </div>
              <div v-if="selected" class="publisher-management">
                <div class="group-heading publisher-identity-row">
                  <div class="publisher-identity">
                    <template v-if="publishers.length > 1">
                      <label for="publisher-switch" class="switch-label">Manage publisher</label>
                      <StyledSelect id="publisher-switch" v-model="activePublisher" aria-label="Manage publisher" :options="publisherOptions" :disabled="busy" class="publisher-switch" />
                    </template>
                    <h3 v-else>{{ selected.name }}</h3>
                    <p class="muted">{{ selected.kind }} publisher · {{ selected.role }}<span v-if="selected.suspended"> · suspended</span></p>
                  </div>
                  <RouterLink :to="`/publishers/${encodeURIComponent(selected.name)}`">Public profile ↗</RouterLink>
                </div>
                <p v-if="publisherLoading" role="status">Loading publisher…</p>
                <div v-if="publisherError" class="notice error" role="alert">{{ publisherError }} <button type="button" class="text-button" @click="loadPublisher(activePublisher)">Retry</button></div>
                <template v-if="!publisherLoading && !publisherError">
                  <section class="publisher-subsection" aria-label="Packages">
                    <h4>Packages</h4>
                    <PackageList v-if="packages?.packages.length" :packages="packages.packages" />
                    <p v-else-if="packages" class="muted">No published packages.</p>
                  </section>
                  <section class="publisher-subsection" aria-label="Public description">
                    <h4>Public description</h4>
                    <form v-if="selected.role === 'owner'" class="stacked-form" @submit.prevent="savePublisherProfile">
                      <label class="sr-only" for="publisher-description">Public description</label>
                      <textarea id="publisher-description" v-model="publisherDescription" maxlength="2000" rows="3" placeholder="Describe this publisher"></textarea>
                      <p v-if="error && actionErrorTarget === 'publisher-profile'" class="field-error" role="alert">{{ error }}</p>
                      <button class="button" :disabled="busy">Save description</button>
                    </form>
                    <p v-else class="muted">{{ selected.description || 'No public description.' }}</p>
                  </section>
                  <section class="publisher-subsection" aria-label="Members">
                    <div class="members-heading"><h4>Members</h4>
                      <button v-if="selected.role === 'owner' && selected.kind === 'organization'" id="publisher-invite-trigger" type="button" class="button secondary small"
                        aria-controls="publisher-invite-panel" :aria-expanded="showInvite" :disabled="busy" @click="toggleInvite">{{ showInvite ? 'Cancel invite' : 'Invite member' }}</button>
                    </div>
                    <p v-if="error && actionErrorTarget === 'members'" class="field-error" role="alert">{{ error }}</p>
                    <ul v-if="members.length" class="simple-list"><li v-for="member in members" :key="member.id">
                      <span><strong>{{ member.login }}</strong><small v-if="selected.role !== 'owner' || isLastOwner(member)" class="muted">{{ isLastOwner(member) ? 'Sole owner' : member.role }}</small></span>
                      <div v-if="selected.role === 'owner' && !isLastOwner(member)" class="row-actions">
                        <StyledSelect :model-value="member.role" :options="memberRoleOptions" :disabled="busy" :aria-label="`Role for ${member.login}`" compact @update:model-value="value => setRole(member, value)" />
                        <button type="button" class="text-button danger" :disabled="busy" @click="removeMember(member)">Remove</button>
                      </div>
                    </li></ul>
                    <p v-else class="muted">No members to display.</p>
                    <div v-if="selected.role === 'owner' && selected.kind === 'organization'" v-show="showInvite" id="publisher-invite-panel" class="invite-panel" role="region" aria-label="Invite a member">
                      <form class="stacked-form" @submit.prevent="invite">
                        <div class="form-field"><label for="invite-username">GitHub username</label><input id="invite-username" v-model="inviteGithubUsername" required maxlength="39" autocomplete="off" placeholder="username" /></div>
                        <div class="form-field"><label for="invite-role">Role</label><StyledSelect id="invite-role" aria-label="Invitation role" v-model="inviteRole" :options="inviteRoleOptions" :disabled="busy" /></div>
                        <p v-if="inviteError" class="field-error" role="alert">{{ inviteError }}</p>
                        <button class="button" :disabled="busy || !inviteGithubUsername.trim()">{{ busy ? 'Sending…' : 'Send invitation' }}</button>
                      </form>
                    </div>
                  </section>
                </template>
              </div>
            </template>
          </section>

          <section v-if="activeTab === 'invitations'" class="tab-section"><h2>Invitations</h2><p class="section-lead">Join publishers that have invited your GitHub account.</p>
            <template v-if="loadedTabs.invitations"><p v-if="error && actionErrorTarget === 'invitations'" class="field-error" role="alert">{{ error }}</p><ul v-if="invitations.length" class="simple-list"><li v-for="invitation in invitations" :key="invitation.id"><span><strong>{{ invitation.publisher }}</strong><small class="muted">{{ invitation.role }} · expires {{ formatDate(invitation.expires_at) }}</small></span><button class="button small" :disabled="busy" @click="action(() => mutation(`/api/v1/invitations/${invitation.id}/accept`, 'POST', {}, account!.csrf_token), 'Invitation accepted.', 'invitations')">Accept</button></li></ul><div v-else class="inline-empty"><strong>No invitations</strong><p>Invitations to join a publisher will appear here.</p></div></template>
          </section>

          <section v-if="activeTab === 'tokens'" class="tab-section"><h2>Access tokens</h2><p class="section-lead">Create scoped tokens for automated publishing. A new token is shown only once.</p>
            <div v-if="newToken" class="notice warning" role="status"><strong>Copy this token now.</strong><code class="digest">{{ newToken }}</code><button type="button" class="text-button" @click="newToken = ''">Dismiss</button></div>
            <template v-if="loadedTabs.tokens"><form v-if="publishers.length" class="stacked-form" @submit.prevent="createToken"><h3>Create token</h3><div class="form-field"><label for="token-publisher">Publisher</label><StyledSelect id="token-publisher" aria-label="Publisher for token" v-model="activePublisher" :options="tokenPublisherOptions" :disabled="busy" /></div><label>Token name <input v-model="tokenName" required maxlength="80" placeholder="CI publication" /></label><label>Package restriction (optional) <input v-model="tokenPackage" placeholder="package-name" /></label><label>Expires in days <input v-model.number="tokenDays" type="number" min="1" max="90" required /></label><p v-if="error && actionErrorTarget === 'token-create'" class="field-error" role="alert">{{ error }}</p><button class="button" :disabled="busy || !tokenName.trim()">{{ busy ? 'Creating…' : 'Create token' }}</button></form><p v-else class="muted">Create a publisher before creating a token.</p>
              <div class="management-group"><h3>Existing tokens</h3><p v-if="error && actionErrorTarget === 'tokens-list'" class="field-error" role="alert">{{ error }}</p><ul v-if="tokens.length" class="simple-list"><li v-for="token in tokens" :key="token.id"><span><strong>{{ token.name }}</strong><small class="muted">{{ token.publisher }}{{ token.package ? '/' + token.package : '' }} · {{ token.permission }} · expires {{ formatDate(token.expires_at) }} · {{ token.revoked ? 'revoked' : 'active' }}</small></span><button v-if="!token.revoked" type="button" class="text-button danger" :disabled="busy" @click="revokeToken(token)">Revoke</button></li></ul><p v-else class="muted">No access tokens.</p></div></template>
          </section>

          <section v-if="activeTab === 'sessions'" class="tab-section"><h2>Sessions</h2><p class="section-lead">Review where your account is signed in.</p><template v-if="loadedTabs.sessions"><p v-if="error && actionErrorTarget === 'sessions-list'" class="field-error" role="alert">{{ error }}</p><ul v-if="sessions.length" class="simple-list"><li v-for="session in sessions" :key="session.id"><span><strong>{{ session.current ? 'This browser' : 'Other session' }}</strong><small class="muted">Started {{ formatDate(session.created_at) }} · expires {{ formatDate(session.expires_at) }}</small></span><button type="button" class="text-button danger" :disabled="busy" @click="revokeSession(session)">Revoke</button></li></ul><div v-else class="inline-empty"><strong>No sessions to display</strong><p>Refresh this page to try again if you recently signed in.</p></div></template></section>

          <section v-if="activeTab === 'administration' && account.administrator" class="tab-section"><h2>Administration</h2><p class="section-lead">Manage Registry accounts, publishers, and package visibility.</p><template v-if="loadedTabs.administration">
            <div class="management-group"><h3>Accounts</h3><p v-if="error && actionErrorTarget === 'admin-accounts'" class="field-error" role="alert">{{ error }}</p><ul v-if="adminAccounts.length" class="simple-list"><li v-for="user in adminAccounts" :key="user.id"><span><strong>{{ user.login }}</strong><small class="muted">{{ user.suspended ? 'suspended' : 'active' }} · created {{ formatDate(user.created_at) }}</small></span><button type="button" class="text-button danger" :disabled="busy || user.id === account.id" @click="suspendAccount(user)">{{ user.suspended ? 'Restore' : 'Suspend' }}</button></li></ul><p v-else class="muted">No accounts to display.</p></div>
            <div class="management-group"><h3>Publisher status</h3><p v-if="error && actionErrorTarget === 'admin-publisher'" class="field-error" role="alert">{{ error }}</p><form class="stacked-form" @submit.prevent><label>Publisher name <input v-model="adminPublisher" required /></label><div class="action-row"><button type="button" class="button secondary" :disabled="busy || !adminPublisher.trim()" @click="suspendPublisher(true)">Suspend</button><button type="button" class="button secondary" :disabled="busy || !adminPublisher.trim()" @click="suspendPublisher(false)">Restore</button></div></form></div>
            <div class="management-group"><h3>Package discovery moderation</h3><p v-if="error && actionErrorTarget === 'admin-moderation'" class="field-error" role="alert">{{ error }}</p><p class="muted">Hidden packages leave public discovery. Published versions remain available to existing locks.</p><form class="stacked-form" @submit.prevent="setVisibility(moderationPublisher, moderationPackage, true, moderationReason)"><label>Publisher <input v-model="moderationPublisher" required /></label><label>Package <input v-model="moderationPackage" required /></label><label>Reason <input v-model="moderationReason" required maxlength="500" /></label><button class="button" :disabled="busy">Hide package</button></form><h4>Hidden packages</h4><ul v-if="hiddenPackages.length" class="simple-list"><li v-for="item in hiddenPackages" :key="item.publisher + '/' + item.package"><span><strong>{{ item.publisher }}/{{ item.package }}</strong><small class="muted">{{ item.reason }}</small></span><button type="button" class="text-button" :disabled="busy" @click="setVisibility(item.publisher, item.package, false, '')">Restore</button></li></ul><p v-else class="muted">No hidden packages.</p></div>
            <div class="management-group"><h3>Recent audit</h3><ul v-if="audit.length" class="simple-list"><li v-for="event in audit" :key="event.id"><span><strong>{{ event.action }} · {{ event.subject }}</strong><small class="muted">{{ formatDate(event.at) }}</small></span></li></ul><p v-else class="muted">No audit events.</p></div>
          </template></section>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.account-page{width:min(100%,960px);margin:0 auto;padding:2.1rem 0 2.8rem;font-size:.9rem;line-height:1.45}
.account-layout{display:grid;grid-template-columns:minmax(0,210px) minmax(0,1fr);gap:clamp(2.5rem,4vw,3.4rem);align-items:start}
.account-identity,.account-management{min-width:0}
.account-avatar{display:flex;align-items:center;justify-content:center;width:184px;height:184px;max-width:100%;border:1px solid var(--accent);border-radius:50%;object-fit:cover}
.avatar-fallback{background:var(--surface);color:var(--accent);font-size:3rem;font-weight:700}
.account-identity h1{margin:.85rem 0 .1rem;font-size:1.35rem;line-height:1.2;letter-spacing:-.025em;overflow-wrap:anywhere}
.identity-login{margin:0 0 .65rem;color:var(--muted);font-size:.88rem;overflow-wrap:anywhere}
.github-link{font-size:.83rem}
.account-tabs{display:flex;gap:.2rem;overflow:visible;border-bottom:1px solid var(--line)}
.account-tabs button{flex:none;min-height:39px;padding:.52rem .78rem;border:1px solid transparent;border-top:2px solid transparent;border-radius:5px 5px 0 0;background:transparent;color:var(--muted);font:inherit;font-size:.82rem;white-space:nowrap;cursor:pointer}
.account-tabs button:hover{background:var(--surface);color:var(--ink)}
.account-tabs button.active{border-color:var(--line);border-top-color:var(--accent);border-bottom-color:var(--canvas);background:var(--soft);color:var(--ink);font-weight:600}
.account-tabs button:focus-visible,.account-page button:focus-visible,.account-page a:focus-visible,.account-page input:focus-visible,.account-page textarea:focus-visible{outline:2px solid var(--focus);outline-offset:2px}
.account-panel{min-width:0}.account-panel:focus-visible{outline:2px solid var(--focus);outline-offset:3px}
.tab-section{padding-top:1.35rem}
.tab-section h2{margin:0 0 .32rem;font-size:1.45rem;line-height:1.25;letter-spacing:-.025em}
.section-lead{max-width:60ch;margin:0 0 1.2rem;color:var(--muted);font-size:.87rem;line-height:1.5}
.account-role{display:inline-block;margin:.1rem 0 .8rem;padding:.22rem .52rem;border-radius:3px;background:var(--soft);color:var(--accent);font-size:.78rem;font-weight:650}
.management-group{min-width:0;margin-top:1.6rem;padding:0;border:0}
.management-group h3,.tab-section h3{margin:0 0 .55rem;font-size:1.08rem;line-height:1.3;letter-spacing:-.01em}
.management-group h4{margin:1.25rem 0 .4rem;font-size:.93rem;line-height:1.35}
.group-lead{margin:-.15rem 0 .85rem;color:var(--muted);font-size:.84rem}
.group-heading{display:flex;justify-content:space-between;gap:1rem;align-items:start}
.group-heading p{margin:0;color:var(--muted);font-size:.81rem}.group-heading a{font-size:.82rem;white-space:nowrap}
.publisher-section-heading{display:flex;justify-content:space-between;align-items:start;gap:1rem}
.publisher-section-heading .section-lead{margin:0}.publisher-section-heading .button{flex:none}
.publisher-empty{margin:1.3rem 0}.publisher-empty h3{margin:0 0 .2rem}.publisher-empty p{margin:0;color:var(--muted)}
.create-publisher{margin:1.25rem 0 1.5rem;padding-bottom:1.4rem;border-bottom:1px solid var(--line)}
.create-publisher h3{margin:0 0 .3rem}
.publisher-management{margin-top:1.35rem}
.publisher-identity{min-width:0;width:min(100%,320px)}.publisher-identity h3{margin:0 0 .2rem;font-size:1.12rem;overflow-wrap:anywhere}
.publisher-identity p{margin:0;color:var(--muted);font-size:.81rem}
.switch-label{display:block;color:var(--muted);font-size:.76rem;font-weight:600}
.publisher-switch{width:100%;margin:.25rem 0 .4rem}
.publisher-subsection{margin-top:1.25rem}.publisher-subsection h4{margin:0 0 .4rem;font-size:.93rem;line-height:1.35}
.members-heading{display:flex;justify-content:space-between;align-items:center;gap:.75rem;margin-bottom:.4rem}.members-heading h4{margin:0}
.invite-panel{max-width:440px;margin-top:1rem}
.stacked-form{display:grid;gap:.78rem;max-width:440px;padding:0}
.stacked-form label,.form-field{display:grid;gap:.3rem;min-width:0;font-size:.83rem;font-weight:600}
.stacked-form :is(input,textarea){width:100%;min-width:0;min-height:40px;padding:.43rem .7rem;border:1px solid var(--line);border-radius:5px;background:var(--surface);color:var(--ink);font:inherit;font-size:.87rem;font-weight:400;line-height:1.4}
.stacked-form textarea{min-height:78px;resize:vertical}
.stacked-form :is(input,textarea):hover{border-color:var(--muted)}
.stacked-form :is(input,textarea)[aria-invalid=true]{border-color:var(--error)}
.stacked-form :is(input,textarea)::placeholder{color:var(--muted);opacity:.8}
.field-help,.field-error{margin:0;font-size:.76rem;font-weight:400;line-height:1.4}.field-help{color:var(--muted)}.field-error{color:var(--error)}
.account-page .button{min-height:38px;padding:.46rem .85rem;border-radius:5px;font-size:.83rem;font-weight:650}
.account-page .button.small{min-height:34px;padding:.35rem .7rem}
.stacked-form .button{justify-self:start;margin-top:.12rem}
.text-button{font-size:.82rem}.text-button.danger{color:var(--error)}
.simple-list{border-top:1px solid var(--line)}.simple-list li{gap:.8rem;padding:.72rem 0;min-width:0}.simple-list li>span{min-width:0;overflow-wrap:anywhere}.simple-list small{margin-top:.16rem;font-size:.77rem;line-height:1.4;overflow-wrap:anywhere}
.row-actions{display:flex;align-items:center;gap:.45rem;flex-wrap:wrap}
.inline-empty{padding:.4rem 0}.inline-empty strong{font-size:.9rem}.inline-empty p{margin:.2rem 0 0;color:var(--muted)}
.digest{margin:.55rem 0;overflow-wrap:anywhere}.notice{margin:.7rem 0;padding:.7rem .8rem;font-size:.83rem}
.account-status{padding:.6rem 0;color:var(--muted)}
.signed-out{max-width:540px;padding:.5rem 0}.signed-out h1{margin:0 0 .55rem;font-size:1.8rem}.signed-out p:not(.eyebrow){color:var(--muted)}.signed-out .button{margin-top:.35rem}
@media(max-width:900px){.account-tabs{overflow-x:auto;overflow-y:hidden;scrollbar-width:none}.account-tabs::-webkit-scrollbar{display:none}}
@media(max-width:760px){.account-page{padding:1.5rem 0 2.3rem}.account-layout{grid-template-columns:1fr;gap:1.4rem}.account-identity{display:grid;grid-template-columns:84px minmax(0,1fr);gap:0 .9rem;align-items:center}.account-avatar{grid-row:1 / span 3;width:84px;height:84px}.avatar-fallback{font-size:1.5rem}.account-identity h1{margin:0;font-size:1.17rem}.identity-login{margin:0}.github-link{font-size:.8rem}}
@media(max-width:480px){.account-page{padding-top:1.2rem}.account-identity{grid-template-columns:72px minmax(0,1fr)}.account-avatar{width:72px;height:72px}.account-tabs button{padding:.5rem .68rem}.tab-section{padding-top:1.15rem}.group-heading{flex-wrap:wrap}.publisher-section-heading{flex-wrap:wrap}.simple-list li{align-items:start;flex-wrap:wrap}.action-row{flex-wrap:wrap}}
</style>
