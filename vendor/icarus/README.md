# Icarus Verilog for WebAssembly

These three unmodified JavaScript loaders and WebAssembly modules are from
[VeriSim, commit 3006b77269aede691484a541d8673e8d2201ea0a](https://github.com/senolgulgonul/verisim/tree/3006b77269aede691484a541d8673e8d2201ea0a).
The Icarus Verilog project is copyright Stephen Williams and contributors and uses GPL-2.0-or-later with component-specific terms. See the accompanying [license](LICENSE) and the individual source headers.

- The [upstream source](https://github.com/steveicarus/iverilog/tree/c7530db) is included as `build/iverilog-c7530db.tar.gz`.
- The port's original build scripts, smoke test and WebAssembly patch are in [build/](build/).
- For a local source tree, unpack that tar file into an empty directory, apply `build/iverilog-wasm.patch` once, and use the compilation and linking stages in the included build script with Emscripten 6.0.0. To use the upstream script directly on a Linux build host, run `bash build/build.sh`. That script downloads its Emscripten toolchain and the matching sources.
- The browser runner only exchanges HDL, text output and generated VCD with an ephemeral Web Worker. Silicon Lab does not bundle VeriSim's web application, Yosys or its schematic viewer.
- File checksums for this copy are listed in SHA256SUMS.

