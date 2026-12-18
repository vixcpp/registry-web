# Publish a package version

Publication makes one immutable library version available through the Registry. It is distinct from pushing a Git repository. You need Vix 3.0.2, a valid `vix.package.toml`, and an owner or maintainer role for the named publisher. Start with the [native library tutorial](/docs/library), then replace its illustrative namespace with one you control.

## Prepare the release

1. Check the package identity, version, `[[exports]]`, public include roots and transitive requirements.
2. Run `vix build` and `vix test` if you registered tests. Test exports from a separate consumer when possible.
3. Review the entire package root. The publisher must exclude credentials and unrelated files; there is no general `.gitignore` filter or public `--dry-run` archive listing.
4. Choose a new semantic version in `vix.package.toml`. An existing version with different content cannot be overwritten.

```terminal
vix build
vix publish
```

`vix publish` reads the manifest, packages the source tree, computes a SHA-256 content identity, then submits the package contract and object. It does not build or test first. The command has no public `--force`, `--dry-run`, `--registry` or `--token` option. See the authoritative [CLI publish reference](https://vixcpp.com/docs/toolchain/commands/publish/).

## Approve in the browser

Without a token in an interactive terminal, the official Registry flow prints an HTTPS URL and short code. Open the URL, sign in with GitHub, and inspect the exact publisher, package, version and content digest on the approval page. An owner or maintainer must explicitly approve or deny. The CLI waits for a short-lived, one-use grant, then completes publication. The CLI's polling window is up to ten minutes. GitHub sign-in alone is not approval or namespace ownership.

An expired, denied or unauthorized request does not authorize a release. After an uncertain network interruption, inspect the package page before retrying. An identical repeated publication is idempotent; different content for the same version is rejected. The Registry stores the accepted version immutably, though an authorized lifecycle action can later deprecate, yank or revoke it.

## Verify and consume

Find the release in the [catalog](/packages), inspect its version and lifecycle state, then create a separate native project. Use `vix add <your-publisher>/math --version exact=1.0.0`, `vix install`, `vix build` and a consumer that uses export `core`. The angle-bracket publisher is a placeholder, not an existing package. Never publish tutorial releases merely to test this guide. For CI, use a scoped token instead of browser approval; see [CI publication](/docs/ci). For failures, see [troubleshooting](/docs/troubleshooting).
