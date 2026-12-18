# Manage dependencies

A dependency declaration names what your project needs. A lockfile records the exact graph chosen for it. Acquisition and compilation are separate steps, which makes it possible to review a selection before building.

| Command | Effect |
| --- | --- |
| `vix add publisher/package` | Adds a direct Registry requirement, resolves metadata and writes `vix.toml` and `vix.lock`. |
| `vix install` | Acquires or reuses the locked content and verifies it. It does not choose a newer release or compile targets. |
| `vix update` | Re-resolves all declared roots and writes a new lockfile. It does not upgrade the CLI. |
| `vix remove publisher/package` | Removes a direct root and unreachable locked nodes, not source references or cached bytes. |
| `vix build` / `vix run` | Prepare needed package content, build targets, then optionally run an executable. |

Run these commands from a native project root containing `vix.toml`. Use `vix add publisher/package --version exact=1.0.0` for one release or `--version compatible=1.0.0` for an eligible compatibility family. Without `--version`, Vix chooses the highest eligible stable release and declares a compatible minimum. `vix add` does not compile a package. See [version selection](/docs/versions) before changing constraints.

## Aliases and exports

A direct requirement's `alias` is its local name in the project. A package's `[[exports]]` defines a public target name. When Vix cannot infer the only export for the only executable target, attach it explicitly under the consuming `[[targets]]`:

```toml title="vix.toml fragment"
[[targets.package-uses]]
package = "hello-lib"
target = "hello"
visibility = "private"
```

Here `hello-lib` is the local alias and `hello` is the verified export of `gaspardkirira/hello-lib@1.0.0`. A library can use public visibility where propagation is needed. Read the [manifest reference](https://vixcpp.com/docs/toolchain/manifests/vix-toml/) for target rules.

## Update and remove

```terminal
vix update
vix install
vix build
```

Run `vix test` as well when the project registers tests. `vix update` resolves all roots, including transitive requirements. Exact pins remain exact; compatible releases or moving Git refs may change. Review the lockfile diff. A conflicting requirement or cycle fails resolution rather than selecting two versions of one Registry identity. To change an exact pin, edit the manifest deliberately and run `vix update`; repeating an identical `vix add` does not refresh a stale lock. After `vix remove gaspardkirira/hello-lib`, remove source includes and target uses that depend on it.

Git and Registry packages can share one graph. A Git source needs a valid `vix.package.toml`; `vix add` accepts a Git URL and `--branch`, `--tag` or full `--commit` selector. A directory or arbitrary archive is not a Git dependency. See the [Toolchain dependency guide](https://vixcpp.com/docs/toolchain/dependencies/) for the complete graph model.
