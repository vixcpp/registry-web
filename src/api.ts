export const API_ORIGIN = (import.meta.env.VITE_REGISTRY_API_URL || 'https://api.registry.vixcpp.com').replace(/\/$/, '')

export interface RegistryStats { packages: number; versions: number; publishers: number; downloads: number }
export interface PackageSummary {
  publisher: string; name: string; identity: string; latest_version: string
  description: string | null; published_at: number | null
  downloads: number; downloads_7d: number; downloads_30d: number
}
export interface Dependency {
  alias: string; source: 'registry' | 'git'; publisher?: string; name?: string
  repository?: string; registry?: string; exact?: string; compatible?: string
}
export interface PackageVersion {
  version: string; content_id: string; published_at: number | null
  state: 'published' | 'deprecated' | 'yanked' | 'revoked'; reason: string | null
  downloads: number; dependencies: Dependency[]
  description: string | null; readme: string | null; license_text: string | null
  license: string | null; repository: string | null; homepage: string | null; keywords: string[]
}
export interface PackageDetails {
  publisher: string; name: string; identity: string; latest_version: string
  description: string | null; readme: string | null; license: string | null
  license_text?: string; repository: string | null; versions: PackageVersion[]
  homepage: string | null; keywords: string[]
  downloads: number; downloads_7d: number; downloads_30d: number
  download_history: { day: number; count: number }[]
  publisher_profile?: { kind: string; description: string }
}
export interface CatalogPage { packages: PackageSummary[]; total: number; page: number; page_size: number }
export interface Account {
  id: number; github_id: number; login: string; display_name: string
  avatar_url: string; administrator: boolean; csrf_token: string
}
export interface Publisher { name: string; kind: 'personal' | 'organization'; role: string; description: string; suspended: boolean }
export interface AccessToken {
  id: string; name: string; publisher: string; package: string | null
  permission: string; created_at: number; expires_at: number
  revoked: boolean; last_used_at: number | null
}
export interface Invitation { id: string; publisher: string; role: string; expires_at: number }
export interface PendingAuthorization {
  publisher: string; package: string; version: string; content_id: string
  expires_at: number; status: string
}

export class ApiError extends Error {
  constructor(public status: number, public code: string) { super(code.replaceAll('_', ' ')) }
}

export async function api<T>(path: string, options: RequestInit = {}, csrf?: string): Promise<T> {
  const headers = new Headers(options.headers)
  if (options.body) headers.set('Content-Type', 'application/json')
  if (csrf) headers.set('X-CSRF-Token', csrf)
  const response = await fetch(API_ORIGIN + path, { ...options, headers, credentials: 'include' })
  if (!response.ok) {
    let code = `HTTP ${response.status}`
    try { code = (await response.json()).error || code } catch { /* Preserve HTTP status. */ }
    throw new ApiError(response.status, code)
  }
  if (response.status === 204) return undefined as T
  return await response.json() as T
}

export function mutation<T>(path: string, method: 'POST' | 'PUT' | 'DELETE',
                            body: unknown, csrf: string): Promise<T> {
  return api<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) }, csrf)
}

export function formatDate(epoch: number | null): string {
  return epoch === null ? 'Date unavailable' : new Date(epoch * 1000).toLocaleDateString('en', {
    year: 'numeric', month: 'short', day: 'numeric'
  })
}
