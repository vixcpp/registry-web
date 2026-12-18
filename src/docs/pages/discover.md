# Find and assess packages

Start at [Browse packages](/packages). Search by package or publisher text. The catalog supports name, popularity and recent sorting, plus pagination. A package identity uses `publisher/package`; the same text in a different logical Registry is a different identity.

## Read a package page

Open a result to inspect its description, publisher, selected and available versions, lifecycle status, dependencies, README when supplied, declared license and repository link when available, and download history. The installation command names the selected release. Follow the publisher link to see its public profile.

Descriptions, READMEs, license declarations and source URLs come from package authors. Their presence is not an independent security audit, a compatibility guarantee or proof that code is safe. Check exports in the published `vix.package.toml` or with the CLI before writing a consumer target. The currently published [hello-lib](/gaspardkirira/hello-lib) exposes `hello` and `hello::greet()`; it does not publish a README.

## Choose a version

Prefer an eligible stable release. A deprecated release remains available with a warning. Yanked and revoked releases have different restrictions; consult [versions and lifecycle](/docs/versions). A package page reflects catalog data, while `vix add` uses authenticated release metadata for selection. A network or trust failure is not proof that a package does not exist.

For available search parameters and public response shapes, see the [HTTP API reference](/docs/api). For CLI selection, see [manage dependencies](/docs/dependencies).
