# Versions, locks and lifecycle

Applications need repeatable selections. `vix.toml` declares requirements; generated `vix.lock` records exact Registry versions or Git commits, source identities, content digests and dependency edges. Review and commit both files. Do not edit lockfile hashes by hand. A lockfile does not pin your compiler, SDK or operating system.

## Select a version

| Requirement | Eligible Registry versions |
| --- | --- |
| `exact=1.2.3` | Only that release, subject to lifecycle policy. An explicit prerelease can be requested. |
| `compatible=1.2.3` | Stable releases in major `1` at or above `1.2.3`. |
| `compatible=0.2.3` | Stable releases in minor `0.2` at or above `0.2.3`. |
| `compatible=0.0.3` | Only `0.0.3`. |

Compatible minima must be stable; prereleases are excluded from compatible selection. The resolver selects one version for a logical Registry identity across direct and transitive requirements. Conflicts or cycles fail resolution. `vix update` may select another eligible version if the declared constraint permits it. `vix install` keeps the lock selection and fails when the lock is missing or stale; run `vix update`, review the new lock, then install.

## Work offline

```terminal
vix install --offline
```

Offline installation makes no package-source requests. It requires the exact verified content and sufficient previously acquired trust state. Missing content fails rather than silently fetching it. A disconnected client cannot discover a newly published revocation, but it still enforces authenticated revocation state already stored locally.

## Lifecycle states

| State | New selection | Locked or exact use |
| --- | --- | --- |
| Published | Eligible when requirements match. | Available after normal verification. |
| Deprecated | Eligible with a warning. | Available with the warning. |
| Yanked | Excluded from ordinary new selection. | Exact and locked use follow authenticated lifecycle policy; inspect the diagnostic. |
| Revoked | Rejected. | Rejected once the state is authenticated, even with cached content. |

Lifecycle metadata may change without rewriting immutable package content. An already published version cannot be replaced with different bytes. For a revoked release, inspect the reason and select a reviewed replacement; an exact pin may need deliberate editing. Online install refreshes relevant authenticated lifecycle metadata. See [security](/docs/security) and the full [Toolchain lockfile reference](https://vixcpp.com/docs/toolchain/manifests/vix-lock/).
