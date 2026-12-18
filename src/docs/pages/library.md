# Create a native library

A Registry package needs a buildable native target and a package contract that tells consumers which target is public. This example is a **local tutorial package**, not a published `example/math` release. Replace `example` with a publisher you control before publication.

## Project layout

```text
math/
  include/math.hpp
  src/math.cpp
  vix.toml
  vix.package.toml
  README.md
  LICENSE
```

The two manifests and declared source and include directories are essential here. `README.md` and `LICENSE` are recommended for consumers; the optional license field is a publisher declaration, not a legal review. The public header and implementation agree:

```cpp title="include/math.hpp"
#pragma once

namespace math {
int add(int left, int right);
}
```

```cpp title="src/math.cpp"
#include <math.hpp>

namespace math {
int add(int left, int right) { return left + right; }
}
```

```toml title="vix.toml"
format = 1

[project]
name = "math"
cxx-standard = "c++20"

[[targets]]
name = "math_core"
kind = "static"
sources = ["src/math.cpp"]

[targets.includes]
public = ["include"]
```

`math_core` is the local native build target. The include root makes `#include <math.hpp>` available to consumers. Static and shared targets compile sources; an `interface` target can expose headers without a compiled library.

```toml title="vix.package.toml"
format = 1

[package]
source = "registry"
registry = "vix"
publisher = "example"
name = "math"
version = "1.0.0"
description = "Small integer arithmetic library"
license = "MIT"

[integration]
type = "native-vix"
include-roots = ["include"]

[[exports]]
name = "core"
project-target = "math_core"
```

Consumers see export `core`, which maps to target `math_core`. `publisher = "example"` states intended identity; it does not confer ownership. The Registry checks publisher permission at publication. `[[packages]]` in this contract can declare transitive Registry or Git requirements when the library needs them. Those sources must remain resolvable for consumers. See the [complete package format](https://vixcpp.com/docs/toolchain/manifests/vix-package-toml/) and [project format](https://vixcpp.com/docs/toolchain/manifests/vix-toml/).

## Validate locally

Run `vix build` from `math/` and compile a separate consumer against the export. `vix publish` checks the package contract but does not run your build or tests. Inspect the publication root before submission: `.git` and `.vix` are excluded, but other regular files, including hidden configuration and `vix.lock`, can enter the package object. Keep secrets outside the root. Continue with [publish a release](/docs/publish).

## Other integration and dependencies

A `cmake-config` package uses `config-name` and `cmake-target` exports instead of `project-target`. Its integration section and export have this shape:

```toml title="CMake integration fragment"
[integration]
type = "cmake-config"
config-name = "Math"

[[exports]]
name = "core"
cmake-target = "Math::core"
```

This is a **manifest fragment**, not a buildable package by itself. The package must supply a working CMake configuration exposing the named target. Consumers need a toolchain with CMake and Ninja; the Registry does not generate that configuration. Test a real consumer before publishing. See the [package manifest reference](https://vixcpp.com/docs/toolchain/manifests/vix-package-toml/) for the exact grammar.

Package-local `[[packages]]` requirements can name Registry versions with `exact` or `compatible`, or Git sources by branch, tag or commit. They form transitive requirements for consumers; the author's lockfile does not force downstream selections. Verify that the declared dependency and its export are available before publication.
