# Troubleshoot Registry workflows

Start with the complete CLI or API error message. A broad `error[P0000]` can represent different package failures; build and run may wrap package preparation errors. Confirm the project directory, `vix --version`, identity, declared version, network and configured Registry before changing trust settings.

| Symptom | Diagnose | Safe next step |
| --- | --- | --- |
| Package or version not found | Compare the exact publisher, package, Registry ID and release against [the catalog](/packages). A network or trust error is a different condition. | Correct the identity or choose an available release; read [discovery](/docs/discover). |
| Invalid `exact=` or `compatible=` | Check three numeric version components and stable minimum rules. | Use a published selector from [versions](/docs/versions); request a prerelease by exact version. |
| Lockfile missing or stale | Compare `vix.toml` and `vix.lock`; install does not re-resolve. | Run `vix update`, inspect the diff, then `vix install`. |
| Dependency conflict or cycle | Inspect direct and transitive constraints in the diagnostic. | Change a root requirement or package release; re-resolve and test. |
| Missing export or build failure | Check actual `[[exports]]`, local alias and `[[targets.package-uses]]`; inspect compiler output. | Correct the target mapping and rebuild; see [library creation](/docs/library). |
| Invalid package manifest | Check `format`, identity, version, integration, include roots and exported target names. | Compare with the [package reference](https://vixcpp.com/docs/toolchain/manifests/vix-package-toml/); run a local build before publishing. |
| Publisher permission denied | Check GitHub session, membership role and publisher identity. Sign-in alone is insufficient. | Ask an owner for an invitation or correct the manifest namespace; see [publishers](/docs/publishers). |
| GitHub sign-in unavailable or failed | The backend's OAuth configuration or callback may be unavailable, or the login flow may have expired. | Retry sign-in; if the service remains unavailable, contact the Registry operator. Do not paste OAuth tokens into URLs. |
| Authorization expired or denied | Check the displayed request identity and elapsed time; browser grants are short-lived. | Start a new `vix publish` attempt and approve only after review. |
| Token invalid or expired | Check token scope, 1 to 90 day expiration, revocation, role and secret injection. | Rotate a token in the Dashboard; avoid printing it. See [CI](/docs/ci). |
| Version already exists with different content | Registry versions are immutable. | Publish a new semantic version; do not retry with a force flag. |
| TLS certificate failure | Check hostname, chain, system CA store and explicit `SSL_CERT_FILE` or `SSL_CERT_DIR`. | Repair trusted CA configuration; do not disable TLS. |
| Metadata signature or authority failure | Check the logical route and independently verified public key. | Correct `registries.toml`; do not trust a key fetched without authentication. See [security](/docs/security). |
| Content digest mismatch | Compare the locked identity and source; content may be corrupted or wrong. | Stop using the object, restore trusted content or refetch online after checking authority. |
| Revoked version | Authenticated lifecycle state rejects use even when cached. | Review the reason, choose an eligible replacement and update the lock. |
| Offline content missing | The exact verified object or trust state is not local. | Run online `vix install` in a trusted environment first. |
| Registry unavailable | Distinguish a timeout or server error from `404`. | Retry later; do not weaken signature or certificate checks. |

The [Toolchain diagnostic index](https://vixcpp.com/docs/diagnostics/) provides command-specific messages. If publication may have completed before a network interruption, inspect the package page before attempting the same release again.
