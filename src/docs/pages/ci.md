# Publish from CI with an access token

Automated builds cannot complete an interactive browser approval. Create a named, scoped publication token in the authenticated [Dashboard](/dashboard), then provide it to the CLI through `VIX_REGISTRY_TOKEN` as a CI secret. This flow is for authorized owners and maintainers.

## Create and protect the token

In **Tokens**, select the publisher, optionally restrict it to one package, name it, and choose an expiration from **1 to 90 days**. The only current permission is `publish`. The raw credential is shown once after creation; the backend stores a hash and cannot show it again. Copy it immediately into your CI secret store. Do not commit it, put it in a manifest, print it in logs or place it in a URL. Revoke it from the Dashboard when no longer needed or if exposed. Revocation, expiration, scope, role and publisher suspension are checked by the backend.

## GitHub Actions example

The following workflow assumes a **self-hosted runner with a separately verified Vix 3.0.2 installation** on its PATH. A hosted runner requires a trusted installation step specific to your environment; this example does not download an unverified executable.

```yaml title=".github/workflows/publish.yml"
name: Publish package
on:
  workflow_dispatch:
jobs:
  publish:
    runs-on: self-hosted
    steps:
      - uses: actions/checkout@v4
      - name: Verify Vix installation
        run: vix --version
      - name: Publish
        env:
          VIX_REGISTRY_TOKEN: ${{ secrets.VIX_REGISTRY_TOKEN }}
          CI: 'true'
        run: vix publish
```

The repository must contain a valid release manifest and authorized publisher identity. Precede publication with your build and tests if they are part of release policy. `CI=true` prevents an interactive browser wait when no token is available. A token for another package, an expired or revoked token, or a role change causes authorization failure; inspect scope and permission rather than printing the secret. See [publish a release](/docs/publish) and [troubleshooting](/docs/troubleshooting).
