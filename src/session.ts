import { ref } from 'vue'
import { api, type Account } from './api'

export const account = ref<Account | null>(null)
export const sessionReady = ref(false)

export async function refreshSession(): Promise<void> {
  try { account.value = await api<Account>('/api/v1/me') }
  catch { account.value = null }
  finally { sessionReady.value = true }
}
