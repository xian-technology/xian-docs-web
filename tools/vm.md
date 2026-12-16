# WebAssembly VM

Use `@xian-tech/vm` to test Xian contracts in Node.js or a browser without
starting a node. Each `VmChain` compiles source and executes transactions
against its own in-memory store. No RPC, wallet or signing key is needed.

## Build the package

Use Node.js 24.5 or newer. Build the browser VM from the same
`xian-contracting` commit as your node. Compare the execution revision
and admission rules before relying on simulation results.

The source example below targets `xvm-execution-20`. Both this build and
the published `vm-wasm-v0.3.1` tag report version `0.3.1`, but that tag
implements `xvm-execution-17`. The package number alone cannot establish
compatibility. For an existing chain, use its approved source revision.

Building from source
requires Rust with the `wasm32-unknown-unknown` target, wasm-pack, Clang
and llvm-ar. On macOS, install LLVM with `brew install llvm`.

In an empty directory, build the package and install it into a new project.

```bash
git clone https://github.com/xian-technology/xian-contracting.git
git -C xian-contracting checkout --detach d69425f803bc11e30ed6d5ce75c02b12cff92bd4
mkdir demo
cd demo
npm init -y
npm pack ../xian-contracting/packages/xian-vm-core/npm
npm install ./xian-tech-vm-0.3.1.tgz
```

## Run a contract locally

Save the following as `demo.mjs` and run `node demo.mjs`. The output is
`0.3.1 42`. Node may also print a WebAssembly import warning.

```js
import { VmChain, runtimeInfo } from "@xian-tech/vm";

const info = JSON.parse(runtimeInfo());
if (info.execution_revision !== "xvm-execution-20" ||
    info.compiler_admission_revision !== "xian-admission-9") {
  throw new Error("Incompatible VM or compiler");
}

const environment = { now: { __time__: [2026, 1, 1, 0, 0, 0, 0] }, chain_id: "local" };
const request = { sender: "alice", environment, chi_budget: 100_000 };
const chain = new VmChain(JSON.stringify({ environment }));
try {
  const deployment = JSON.parse(chain.deploy(JSON.stringify({
    ...request, name: "con_demo", source: "@export\ndef double(value: int):\n    return value * 2\n",
  })));
  if (deployment.status !== 0) throw new Error(deployment.error);

  const outcome = JSON.parse(chain.call(JSON.stringify({
    ...request, contract: "con_demo", function: "double", kwargs: { value: 21 },
  })));
  if (outcome.status !== 0) throw new Error(outcome.error);
  console.log(info.version, outcome.result); // VM version and "42"
} finally {
  chain.free();
}
```

The VM accepts and returns JSON text. A malformed request throws. A failed
transaction returns status `1` and an error. Read `result`, event data and
stored values as wire text to preserve exact decimals and large integers.
Use `{ __fixed__: "1.5" }` for decimal input. Set `commit: false` for a dry run.
TypeScript request and result types are available through
`import type { CallRequest, DeployRequest, TxOutcome } from "@xian-tech/vm/types"`.
The generated `VmChain` declaration uses `Symbol.dispose`. If your project
targets ES2022, add `"ESNext.Disposable"` to the existing `compilerOptions.lib`
list in `tsconfig.json`. The example calls `free()` explicitly so it also
works in runtimes without automatic disposal.

## Run untrusted contracts in a browser

Use a dedicated Web Worker and load the WASM through a bundler. For webpack,
enable `experiments.asyncWebAssembly` and serve the binary as
`application/wasm`.

- Leave metering enabled. Set a positive `chi_budget` on each deployment
  and call. Zero selects the VM ceiling. Disabling metering removes the
  execution step limit.
- Limit input sizes and enforce a deadline in the parent page. A timer
  inside the worker cannot interrupt a synchronous call. The
  [playground](/tools/playground#metering-and-long-running-code) terminates
  the worker after ten seconds and restores a trusted snapshot.
- Keep secrets out of workers. Only import snapshots from trusted sources.
  For shared workspaces, validate inputs and redeploy from source.

## Compare with a node

The JavaScript API is experimental before 1.0. Use
`JSON.parse(runtimeInfo())` to check the engine version, VM profile,
execution revision, gas schedule and compiler admission revision.
Pin the VM separately from the editor compiler and JavaScript SDK.
Run your contract tests and replay saved workspaces before upgrading.

Local calls trust the sender, time and other environment values you provide.
They do not prove that a node would admit, sign or commit a transaction.
Use [xian-js](/tools/xian-js) for signed network transactions and receipt checks.
