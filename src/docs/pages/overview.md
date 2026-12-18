# Vix.cpp Registry

The Vix.cpp Registry is the official catalog and distribution service for versioned C++ library packages. The [Vix Toolchain](https://vixcpp.com/docs/toolchain/) resolves and builds them in native projects. The Registry is one part of Vix.cpp, a C++ programming platform for native software development. It is not the SDK, compiler or complete build system.

A package has a logical Registry ID, a publisher namespace, a name and immutable versions. For example, `vix` and `gaspardkirira/hello-lib` identify a package in the official Registry; `1.0.0` identifies one release. The publisher controls who may publish. A package contract declares its public exports and dependencies. Your project's `vix.toml` declares direct requirements; generated `vix.lock` records the selected graph and content identities.

## Choose a path

- [Use a real package](/docs/install) to create a project and run `gaspardkirira/hello-lib`.
- [Find packages](/docs/discover) to inspect versions, dependencies and publisher-supplied metadata.
- [Create a library](/docs/library) and [publish a release](/docs/publish) when you maintain reusable code.
- [Understand trust](/docs/security) before configuring a private authority.

You can browse without an account. A GitHub sign-in is needed for publisher management and interactive publication approval. Signing in does not itself grant publisher permission. Package acquisition uses the CLI's authenticated Registry metadata, not a web catalog page as a trust anchor.

## Supported baseline

These guides use the published **Vix 3.0.2** CLI. It includes the official Registry public recovery trust anchor and, on qualified Linux hosts, locates a usable system CA bundle when no certificate override is set. Ordinary users do not need to create `registries.toml` for the official service. Private Registries need their own independently verified trust configuration. Check `vix --version` before following commands.

The [Toolchain dependency reference](https://vixcpp.com/docs/toolchain/dependencies/) covers the full resolver and build contract. This documentation focuses on Registry workflows and the public website.
