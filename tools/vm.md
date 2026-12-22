# WebAssembly VM

Use `@xian-tech/vm` to test Xian contracts in Node.js or a browser without
starting a node. Each `VmChain` compiles source and executes transactions
against its own in-memory store. No RPC, wallet or signing key is needed.

## Install the package

Use Node.js 24.5 or newer. To match a source-built node, use its
`xian-contracting` checkout. Install Rust with `rustup`, Clang, LLVM and
`wasm-pack`, then run these commands from the workspace root.

```bash
rustup target add wasm32-unknown-unknown
npm --prefix xian-contracting/packages/xian-vm-core/npm ci
npm --prefix xian-contracting/packages/xian-vm-core/npm run build
mkdir demo
cd demo
npm init -y
npm install ../xian-contracting/packages/xian-vm-core/npm
```

You can also install a compatible [prebuilt package](https://www.npmjs.com/package/@xian-tech/vm)
with `npm install --save-exact @xian-tech/vm`. Check the runtime metadata
against the target [execution policy](/node/upgrading#execution-policy)
before relying on its results.

## Run a contract locally

Save the following as `demo.mjs` and run `node demo.mjs`. It prints the
VM package version followed by `42`.

```js
import { VmChain, runtimeInfo } from "@xian-tech/vm";

const info = JSON.parse(runtimeInfo());
if (info.vm_profile !== "xian_vm_v2" ||
    info.execution_revision !== "xvm-execution-23" ||
    info.gas_schedule !== "xvm-gas-8" ||
    info.compiler_admission_revision !== "xian-admission-11") {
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

Pin the VM separately from the editor compiler and SDK. Check
`JSON.parse(runtimeInfo())` against the target runtime, then rerun your
tests and replay saved workspaces before upgrading.

Local calls trust the sender, time and other environment values you provide.
They do not prove that a node would admit, sign or commit a transaction.
Use [xian-js](/tools/xian-js) for signed network transactions and receipt checks.
