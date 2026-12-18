# Your first Registry package

Use a published library to see how a Registry identity, a local requirement, a package export and a C++ target fit together. This tutorial was run with **Vix 3.0.2** against the real `gaspardkirira/hello-lib@1.0.0` release. Its public export is named `hello`; its header declares `hello::greet()`.

## Create a native project

Install a trusted [Vix 3.0.2 distribution](https://vixcpp.com/docs/installation/) and verify `vix --version`. In an empty working directory, run:

```terminal
vix new registry-hello
cd registry-hello
vix add gaspardkirira/hello-lib --version exact=1.0.0
vix install
```

`vix new` creates `vix.toml` and `src/main.cpp`. `vix add` writes the direct requirement and resolves `vix.lock`; it does **not** download or compile the library. `vix install` acquires or reuses verified content for the locked graph. It does not build C++ targets.

With one executable and one native export, `vix add` also attaches the `hello` export. Check the resulting `vix.toml` for these entries (the generator may format TOML differently):

```toml title="vix.toml"
format = 1

[project]
name = "registry-hello"
cxx-standard = "c++20"

[[packages]]
alias = "hello-lib"
source = "registry"
registry = "vix"
publisher = "gaspardkirira"
name = "hello-lib"

[packages.requirement]
exact = "1.0.0"

[[targets]]
name = "registry-hello"
kind = "executable"
sources = ["src/main.cpp"]

[[targets.package-uses]]
package = "hello-lib"
target = "hello"
visibility = "private"
```

The package alias is local to your project. The export `hello` comes from the published `vix.package.toml` and points to the library's native target. The exact requirement keeps `1.0.0` selected until you deliberately change it.

## Call the library

Replace `src/main.cpp` with:

```cpp title="src/main.cpp"
#include <hello.hpp>
#include <iostream>

int main()
{
    std::cout << hello::greet() << '\n';
}
```

Build and run the project:

```terminal
vix build
vix run
Hello from Vix Registry!
```

`vix build` compiles and links required package and project targets. `vix run` builds as needed and starts the executable. The output above was observed with Vix 3.0.2. Commit both `vix.toml` and `vix.lock` to reproduce the selected graph on another machine; build outputs can still differ across toolchains and platforms.

If the package cannot be found, inspect the [public package page](/gaspardkirira/hello-lib), check the identity and version, then read [troubleshooting](/docs/troubleshooting). A catalog page is useful for discovery; the CLI independently authenticates release metadata.
