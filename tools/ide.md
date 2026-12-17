# Browser IDE

`xian-ide-web` provides a browser editor for Xian contracts, with compiler
checks, contract queries, simulation, and wallet-based deployment and calls.
Private keys stay in the injected wallet. Select the same network in the IDE
and wallet before signing.

Opening a contract from a node creates a read-only source tab with its
original chain ID and RPC endpoint. The tab keeps its source when you switch
networks. The explorer and contract calls require both values to match the
selected network. Choose **Reopen on selected network** to create a separate
tab. Tabs without a recorded network show **Unknown network** until
you open the contract again.

The editor compiles and simulates for `xian_vm_v2`. Enter decimal arguments as decimal text. Integer, decimal and nested JSON argument fields preserve the digits you enter through simulation and wallet signing.

Compiler diagnostics highlight the original text in the editor. Deployment
stores normalized source and canonical Xian VM IR.

**Execute** simulates with the displayed wallet account and requests signing
for that same account. If the account changes during the operation, review the
call with the selected account and try again. Signed actions require an
injected wallet that supports sender binding.

The editor, language tooling, compiler WebAssembly, and editor worker are bundled
with the static site. Loading the editor does not require third-party CDN
scripts; contract execution uses the selected RPC endpoint.
An operation keeps the RPC endpoint it started with. A network change applies
to the next operation.

**Deploy Contract** compiles the active file and opens a typed form when its
constructor takes arguments. Optional fields use the contract defaults when
left blank. The form preserves large integers and fixed-point decimals exactly.
If the file, account, or network changes while the form is open, reopen it to
review the current deployment.

## Run locally

Install the [SDK workspace](/tools/xian-js#packages). From its sibling
`xian-ide-web`, run `npm ci` and then `VITE_XIAN_RPC_URL=http://127.0.0.1:37000 npm run dev`.
The development script builds the client and compiler first. Check Network
settings if a saved selection points to another node.

## Hosting the IDE

Build with optional `VITE_XIAN_RPC_URL` and `VITE_XIAN_NETWORK_LABEL`
environment variables to select a deployment-specific default RPC and named
network preset. Without these values, the default remains
`http://127.0.0.1:26657`. A saved browser network selection takes precedence;
the configured preset remains available in Network settings.

Serve `dist/` over HTTPS, preserving the emitted WASM assets and falling back
to `index.html` for SPA routes. The RPC must be reachable from the browser over
HTTPS and allow the site's origin if hosted separately. Build-time settings
are public and must never contain credentials. Users must select the same
network in their wallet before signing transactions.

Build from `xian-ide-web` with a sibling `xian-js` checkout. npm installs the
published `@xian-tech/compiler` package and Vite bundles its WebAssembly
with the IDE. No local compiler build or Rust toolchain is required.

```bash
npm ci --prefix ../xian-js
npm ci
npm run test
npm run lint
VITE_XIAN_RPC_URL=https://rpc.example.org \
VITE_XIAN_NETWORK_LABEL="My network" npm run build
```

Publish only `dist/` to your static web server. The IDE has no backend or
separate compiler service; compiler diagnostics run in the browser.
