# Configure a private Registry

A private Registry has its own logical identity, metadata location, signing authority and publication endpoint. Acquisition and publication use **separate user configuration files**. Do not treat an endpoint URL as a trust key. Obtain public keys from an independently authenticated operator channel; the placeholders below are deliberately incomplete and must be replaced before use.

## Acquisition routing and trust

`registries.toml` lives at `$XDG_CONFIG_HOME/vix/registries.toml`, or `$HOME/.config/vix/registries.toml` when XDG is unset. `VIX_REGISTRY_CONFIG` selects another path. Its format uses `[[registry]]`, `[[trusted-key]]` and optionally `[[recovery-key]]`, **not** `[registries.private]`:

```toml title="registries.toml shape"
format = 1

[[registry]]
id = "private"
authority-id = "your-authority-id"
locations = ["https://registry.example/metadata/v1"]

[[trusted-key]]
authority-id = "your-authority-id"
key-id = "your-verified-key-id"
algorithm = "ed25519"
public-key = "REPLACE_WITH_VERIFIED_64_CHARACTER_LOWERCASE_HEX_PUBLIC_KEY"
```

The `public-key` above is a placeholder and deliberately fails validation. Replace it with a verified 64-character lowercase hex Ed25519 public key. A configured `[[recovery-key]]` can authorize signing-key transitions; verify it independently too. See the exact [routing and trust schema](https://vixcpp.com/docs/toolchain/manifests/registries-toml/). Vix 3.0.2 already knows the official `vix` route, but explicit user configuration is authoritative.

## Publication target and credential source

`publishing.toml` lives in the same user configuration directory; `VIX_PUBLISH_CONFIG` overrides its path. It maps a logical ID to an HTTPS publication API base and names an environment variable. It does **not** contain the token:

```toml title="publishing.toml shape"
format = 1

[registries.private]
endpoint = "https://registry.example"
token_env = "VIX_PRIVATE_REGISTRY_TOKEN"
```

Use `vix add publisher/package --registry private` for acquisition and declare `registry = "private"` in the package contract for publication. Both configurations must refer to that logical ID. The example host and key are not a working service. An absent or invalid explicit file, unknown route, missing token, mismatched authority, broken TLS chain or bad signature is an error, not permission to switch registries or weaken checks. See the [publication configuration schema](https://vixcpp.com/docs/toolchain/manifests/publishing-toml/) and [security guide](/docs/security).
