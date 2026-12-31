# Browser IDE

`xian-ide-web` provides a browser editor for Xian contracts, with compiler
checks, contract queries, simulation, and wallet-based deployment and calls.
Private keys stay in your wallet. Select the same network in the IDE and wallet
before signing.

## Write and deploy

Start a draft from a template. Drafts stay in your browser. The compiler checks
a draft whenever you pause typing.

The **Deploy** panel shows everything the deployment will use: the name on the
network, the constructor arguments, the network and the account. Its button
names the next step, such as **Show the problem**, **Connect wallet** or
**Deploy con_token**. The name starts as `con_` plus the draft's file name,
because the network only accepts user contracts whose name starts with `con_`.
Optional constructor arguments use the contract defaults when left blank.

## Connect a wallet

**Connect wallet** offers the [browser extension](/tools/xian-wallet-browser) and
the [wallet app](/tools/xian-wallet-app). On your phone, open **Apps** and scan
the code, or tap **Open wallet** if the IDE is on the same phone. On desktop,
save the QR code as an image and use **Apps → Connect → Choose QR image**,
then **Pair**. The connection lasts through a reload until you
disconnect in the IDE or in the wallet. It is approved for one network, so
connect again after you switch to another one.

The wallet app connects through WalletConnect. Its encoding cannot carry
very long whole numbers. The IDE refuses such a call and asks you to use the
extension for it.

## Use a deployed contract

Open a contract by name. Its panel lists the exported functions and the stored
state. **Simulate** shows the result and the chi cost without a signature.
**Send transaction** simulates first, adds the SDK's chi margin for that
contract and function, then asks your wallet to sign. The margin can be
larger for votes and unbond claims. The outcome appears under the function. If it says **No answer from the wallet**, the
transaction may have been sent, so look into the wallet's activity before you send
it again.

**Edit a copy** turns the source into a draft.

The IDE keeps a read-only copy with the original chain ID and RPC endpoint.
Contract calls require both values to match the selected network. Otherwise the
panel offers to switch to the copy's network, or to open the contract of the
same name on the selected one. Copies without a recorded network show
**Unknown network** until you open the contract again.

Press `⌘K` (`Ctrl+K`) to search commands, drafts and contract names.

## Details

The editor compiles and simulates for `xian_vm_v2`. Enter decimal arguments as decimal text. Integer, decimal and nested JSON argument fields preserve the digits you enter through simulation and wallet signing.

Compiler diagnostics highlight the original text in the editor. Deployment
stores normalized source and canonical Xian VM IR.

A call is simulated and signed for the wallet account the IDE shows. If the
account changes during the operation, review the call with the selected account
and try again. Signed actions require a
wallet that supports sender binding.

The editor, language tooling, compiler WebAssembly, and editor worker are bundled
with the static site. Loading the editor does not require third-party CDN
scripts; contract execution uses the selected RPC endpoint.
An operation keeps the RPC endpoint it started with. A network change applies
to the next operation.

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
