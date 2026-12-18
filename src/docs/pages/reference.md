# Commands and configuration reference

Use the installed `vix help <command>` for the exact CLI accepted on your machine. The examples below were checked against Vix 3.0.2. Run project commands from a directory with a native `vix.toml`.

| Command | Purpose | Reference |
| --- | --- | --- |
| `vix new <path>` | Create a minimal native project. | [New](https://vixcpp.com/docs/toolchain/commands/new/) |
| `vix add publisher/package [--version exact=X.Y.Z]` | Declare and resolve a direct requirement. | [Add](https://vixcpp.com/docs/toolchain/commands/add/) |
| `vix install [--offline]` | Acquire locked package content. | [Install](https://vixcpp.com/docs/toolchain/commands/install/) |
| `vix update` | Re-resolve all requirements. | [Update](https://vixcpp.com/docs/toolchain/commands/update/) |
| `vix remove publisher/package` | Remove a direct requirement. | [Remove](https://vixcpp.com/docs/toolchain/commands/remove/) |
| `vix build`, `vix run`, `vix test` | Build, run or test targets. | [Commands](https://vixcpp.com/docs/toolchain/commands/) |
| `vix publish` | Submit the current package after authorization. | [Publish](https://vixcpp.com/docs/toolchain/commands/publish/) |

`vix add` also accepts `--version compatible=X.Y.Z`, `--registry <id>` for a configured Registry, and supported Git URL selectors `--branch`, `--tag` or `--commit`. `vix update` has no public per-package selector. `vix publish` has no public force, dry-run or registry flag. See [dependency behavior](/docs/dependencies) and [publication](/docs/publish).

## Files and their roles

| File | Owner and effect |
| --- | --- |
| [`vix.toml`](https://vixcpp.com/docs/toolchain/manifests/vix-toml/) | Project author; targets, direct dependencies and export uses. |
| [`vix.package.toml`](https://vixcpp.com/docs/toolchain/manifests/vix-package-toml/) | Package author; identity, metadata, integration, exports and transitive requirements. |
| [`vix.lock`](https://vixcpp.com/docs/toolchain/manifests/vix-lock/) | Generated graph of exact selections, digests and edges; commit, but do not hand-edit. |
| [`registries.toml`](https://vixcpp.com/docs/toolchain/manifests/registries-toml/) | User-level acquisition routing and trust. Not needed for the implicit official Vix 3.0.2 route. |
| [`publishing.toml`](https://vixcpp.com/docs/toolchain/manifests/publishing-toml/) | Optional user-level private publication endpoints and token variable names. |

## Package contract essentials

`format = 1` selects the grammar. For Registry publication, `[package]` needs `source = "registry"`, a logical `registry`, `publisher`, `name` and `version`. `[integration]` selects `native-vix` with `include-roots`, or a separately buildable `cmake-config` integration. Each `[[exports]]` maps a package-facing name to a native `project-target`, or to a CMake target for CMake integration. Optional description, license, repository, homepage and keywords are publisher-supplied. See the [library tutorial](/docs/library) for a coherent native example. An invalid or missing field fails publication preflight.

Version requirements use `exact` or `compatible`; the [versions guide](/docs/versions) explains eligibility. The HTTP API is documented separately in [API reference](/docs/api). Neither a manifest nor catalog text grants publisher ownership.
