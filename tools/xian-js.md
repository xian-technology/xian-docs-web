# xian-js

`xian-js` is the TypeScript SDK workspace for browsers, wallets, dapps, and
Node.js applications.

On a strict network, `XianAccount.fromPhrase(phrase)` makes the account of a recovery phrase:
offline, for free, and with the same address in every Xian wallet. Pass it as `signer`. Its
[first transaction](/concepts/account-security#the-first-transaction) carries the public keys,
and the client adds them by itself.

```ts
import { XianAccount, XianClient } from "@xian-tech/client";

const account = XianAccount.fromPhrase(phrase); // fromPhrase(phrase, 1) for the next one
console.log(account.address); // can receive now
```

A service that must not hold the recovery keys uses `HybridAccountSigner` with the active credential.
The trusted chain policy determines the wire encoding. Retain the exact
signed transaction for retry and use the RPC hash of its submitted bytes
to look up its receipt. See [account creation and recovery](/concepts/account-security).

For experimental pool-paid payments, save `privateFrameHash` locally before calling `client.broadcastPrivateFee(privateFrame, privateFrameHash)`. After an uncertain response, use `await client.waitForPrivateFee(privateFrameHash)` and sync the private wallet before deciding whether to retry. A timeout does not establish failure. Private submissions, their receipt lookups and pool reads reject redirects, omit credentials and referrers, and disable HTTP caching. Use the final URL of a trusted validating node. A custom Fetch implementation must honor these options. The node still sees the connection, timing and submitted bytes.

`HybridAccountSigner` also signs off-chain proofs, each in its own signing
role. `signPermit(terms)` signs an [XSC-0002 permit](/smart-contracts/standards/xsc-0002)
for the signer's chain and account. `constructPermitMessage(terms)` builds the
same message as xian-py's `construct_permit_message`, byte for byte; both SDKs
check this against one set of shared vectors. `signContractProof(contract,
message)` signs any other message for `crypto.verify_account` in exactly that
contract. `signWalletApproval(proposalId)` approves a wallet proposal, as
`xian-wallet approve` does, and `verifyWalletApproval` checks one.

```ts
const owner = signer.getAddress();
const nonce = BigInt(((await client.getState(token, "permit_nonces", [owner])) as number | bigint | null) ?? 0);
const terms = { tokenContract: token, spender: "con_dex", value: "2.5", deadline: "2099-01-01 00:00:00", nonce };
const signature = signer.signPermit(terms);
// Call `permit` on the token with owner, spender, amount (terms.value), deadline, nonce and signature.
```

## Packages

| Package | Purpose |
| --- | --- |
| `@xian-tech/client` | typed RPC client, transaction builder, signer, watchers, indexed reads |
| `@xian-tech/dex` | protocol-neutral routing, constant-product math, and named DEX execution adapters |
| `@xian-tech/provider` | wallet provider contract, injected-wallet discovery, WalletConnect adapter |
| `@xian-tech/types` | shared public types |
| `@xian-tech/web-kit` | wallet, RPC, formatting, toast, and React helpers |

Install the client in your application and add the other SDK packages you
import. Use the RPC URL from [localnet status](/node/malachite-localnet).

```bash
npm install @xian-tech/client
```

For local compilation with `compileContractArtifacts`, install the optional
prebuilt WASM package unless you inject your own compiler.

```bash
npm install --save-exact @xian-tech/compiler@0.4.0
```

### SDK development

To build the SDK and test the published compiler, run these commands with
Node.js and npm.

```bash
git clone https://github.com/xian-technology/xian-js.git
cd xian-js
npm ci
npm run build
npm run test:compiler
```

The full `npm run validate` suite also needs `../xian-contracting` at the
revision in `release-manifest.json` for wire fixtures and MatRiCT assets.

## DEX Planning

Use `@xian-tech/dex` when an app or agent needs the same exact-input route and
transaction planning as the DEX website without coupling that logic to a wallet or RPC
transport:

```ts
import {
  deadlineFromNow,
  planXianDexV2ExactInExecution,
  selectBestXianDexV2ExactInRoute,
} from "@xian-tech/dex";

const quote = selectBestXianDexV2ExactInRoute({
  pairs,
  fromToken: "currency",
  toToken: "con_usdc",
  amountIn: "10",
  feeBps: 30,
});
if (!quote) throw new Error("No route");

const plan = planXianDexV2ExactInExecution({
  quote,
  recipient: agentAddress,
  allowance,
  slippageBps: 50,
  deadline: deadlineFromNow(15),
  feeOnTransferTokens,
});
```

Supply current typed pair reserves from your own reader, then submit
`plan.calls` in order through your own signer or injected-wallet adapter. The
planner deterministically enumerates routes, calculates price impact and the
minimum output, adds an approval only when allowance is insufficient, selects
the supporting fee-on-transfer entrypoint for flagged source/destination
tokens, and rejects flagged intermediate tokens. If you supply a quote,
use each pair ID at most once. The planner also rejects repeated pairs
when a later hop reverses direction.

For a standard single-hop swap on `con_dex`, the V2 planner calls
`swapExactTokenForToken` with `pair`. Multi-hop swaps and custom routers use
`swapExactTokensForTokens` with `path`. Fee-on-transfer swaps use the supporting
path call. Estimate chi for the planned call with its exact arguments.

Supply reserve balances, allowance and input amounts as exact strings. Fill each pair's `precision0` and `precision1` from token metadata where declared. The V2 adapter applies the router's settlement precision. Other DEXes
can use `selectBestExactInRoute` with their own pool/quote adapter and the
generic execution planner with their own approval and swap-call builders.

## Direct Client Use

Use the client directly when your application owns the private key, such as a
server, test, or local automation process. For this Node.js example, set
`XIAN_PRIVATE_KEY` to a funded standard localnet seed and `XIAN_RECIPIENT`
to the recipient’s 64-character lowercase public key.

```ts
import { Ed25519Signer, XianClient } from "@xian-tech/client";

const signer = new Ed25519Signer(process.env.XIAN_PRIVATE_KEY!);
const client = new XianClient({
  rpcUrl: "http://127.0.0.1:37000",
  dashboardUrl: "http://127.0.0.1:8080",
});

const submission = await client.token("currency").transfer({
  signer,
  to: process.env.XIAN_RECIPIENT!,
  amount: 5,
  mode: "checktx",
  waitForTx: true,
});

console.log(submission.txHash, submission.finalized);
```

Do not put private keys in browser application code. Browser dapps should use
an injected wallet provider.

Dashboard WebSocket subscriptions append `/ws` to the `dashboardUrl` path and preserve
its query parameters. For example, `https://dashboard.example/xian/?route=node`
connects to `wss://dashboard.example/xian/ws?route=node`.

`requestTimeoutMs` bounds the full HTTP request, including reading the JSON
response body, for RPC clients. A caller's abort signal
cancels the same operation. The web-kit RPC store also supports session-only
endpoint selection when persistent storage is not configured.

`verifyMessage` and `verifyXianMessage` reject small-order keys and signature
points, invalid point encodings, and noncanonical signature scalars. Verification
uses the exact message bytes; do not trim or otherwise rewrite signed text.
Key and signature length checks alone do not establish a valid signature.

## Names and avatars

The client reads [XSC-006 names](/smart-contracts/standards/xsc-0006) from the
registry `con_nameservice`:

```ts
import { XianClient, lookupAccount } from "@xian-tech/client";

const client = new XianClient({ rpcUrl: "http://127.0.0.1:37000" });
const found = await lookupAccount(client, "alice");

if (found) {
  console.log(found.account, found.name, found.image);
}
```

`lookupAccount` accepts a name or an account and returns the account, its name and
its picture. It returns `null` for a name nobody has and throws when the node gives
no answer, so that a failed lookup never looks like an unknown name. Look a name up
right before a payment, show the full account and sign the account, not the name.

`image` is a `data:` URL when the picture is stored on the chain and an `https:` URL
when it is on the web. Show it in an image element, never as markup. A web picture
shows its server who is looking. `resolveName`, `accountName` and `nameAvatar` answer
the same questions one at a time.

For the owner of names there are `nameOffer` (prices, period and what the registry may
already take), `nameStanding` (whether a name is free, yours, taken, a contract or
invalid), `ownedNames` with their expiry dates, `ownedPictures` for the NFTs an account
can show, and `nameCalls`, which builds the calls to approve a price, register or renew a
name, make it the primary one and set its picture:

```ts
import { nameCalls, nameOffer, nameStanding, ownedNames } from "@xian-tech/client";

const offer = await nameOffer(client, account); // null without a registry
if (offer?.open && (await nameStanding(client, "alice", account)) === "free") {
  const calls = [nameCalls.approve(offer.price), nameCalls.register("alice")];
  // Send one after the other, each with { sender, signer }.
}

const { names, complete } = await ownedNames(client, account, ["alice"]);
```

This buys the name for one period. To keep it forever, approve `offer.foreverPrice` and
send `nameCalls.register("alice", "forever")`. `foreverPrice` is `null` on a network that
sells names for a period only. `nameCalls.renew` takes the same choice.

`expires` is a date, or `"forever"` for a name without an end. It is `null` for one or two blocks after a registration or renewal. Wait until
that is over before you estimate the next call for that name: an estimate made earlier
is too low. `complete` is `false` when the node has no index. The list then holds the
primary name and those of the names you pass in that belong to the account.

Names can also be sold in [auctions](/products/nameservice). `nameCalls.offer` and
`nameCalls.auction` start one, `approveBid` and `bid` take part, and `settle` or `cancel`
end it. `nameAuction` reads the auction of one name.

To buy a name that somebody has, offer XIAN for it: `nameCalls.approveOffer`, then `makeOffer`.
`withdrawOffer` takes the money back. The owner sells with `allowSale`, then `acceptOffer`.

With a node that has an index (BDS), the events tell more:

```ts
import { nameAuctions, nameHistory, nameStatistics, offersToBuy } from "@xian-tech/client";

const { names, accounts, income, purchases, sales, complete } = await nameStatistics(client);
accounts[0]; // { account, names: ["alice", ...], paid: 1500n }, most names first
purchases[0]; // { name, account, price: 500n, days: 365, renewal: false, at }, oldest first
const events = await nameHistory(client, "alice"); // bought, renewed, given, sold ...
const { auctions } = await nameAuctions(client); // open ones, soonest end first
const { offers } = await offersToBuy(client, "alice"); // open ones, newest first; without a name all of them
```

`paid` and `income` are whole XIAN, or `null` on a network whose registry does not put the
price into its events. `complete` is `false` if there are too many events to read them all.

## Exact numeric arguments

The default client uses `xian_vm_v2`. Pass a safe integer or `bigint` for an
integer, and `fixed("1.000000000000000000000000000001")` from
`@xian-tech/client` for a decimal. Token helpers also accept decimal strings.
Contract calls, state reads, and receipt execution results expose decimals as
`{ __fixed__: "1.25" }`, wide integers as `bigint`, and plain strings as strings.
Pass a returned decimal directly into another contract call or use
`fixedValueText(value)` to display its exact text. The signed transaction
attached to a receipt retains its original wire tags.

```ts
import { fixed, parseContractJson } from "@xian-tech/client";

const amount = fixed("1.000000000000000000000000000001");
const kwargs = parseContractJson('{"shares":9007199254740993,"price":1.25}');
```

`parseContractJson` preserves the original JSON digits while creating typed argument values suitable for simulation and wallet signing.

## Private XIAN wallet inputs

The `@xian-tech/client/matrict-product` entry point handles wallet review and approval on a configured private XIAN network. Use `parsePrivateXianAmount("0.00000001")` to obtain the atomic amount `"1"` and `formatPrivateXianAmount("25000000")` to display `"0.25"`. Keep these values as decimal strings throughout the review.

An invoice file contains one ASCII `xmi1:` invoice, optionally followed by a line ending. Check the selected file's size against `PRIVATE_XIAN_INVOICE_FILE_MAX_BYTES` before reading, then pass its text to `readPrivateXianInvoice`. This checks the spelling and size of the encoded invoice. `privateXianInvoiceFingerprint` returns the lowercase SHA-256 digest of the complete invoice text with its line ending removed. The recipient and payer can compare it through a second channel. Payment preparation checks the invoice's chain and pool binding and its recipient keys. [Private XIAN payments](/concepts/private-xian)

For `deposit`, `transfer` and `withdraw`, pass an explicit numeric `chi` budget in the wallet intent. For a public pool allowance, `chi: "estimate"` opts into simulation with the configured validator. The `estimatePrivatePaymentChi` helper accepts the public allowance and returns the numeric budget for review. A failed estimate requires a new review. A prepared native payment or withdrawal already carries note-owner authorizations, so keep its record local through approval.

Use `loadMatRiCTCheckpoint(options)` to check the pool without reading its
rows. For repeated scans, keep one function returned by
`createMatRiCTHistoryLoader()` and call it with the same options. The first
call verifies all public rows. Further calls recheck the checkpoint and read
only new public ranges. Discarding the loader clears this memory cache.
`loadMatRiCTHistory(options)` performs a full verified read.

`PRIVATE_PAYMENT_CHI` has the usual budget of each operation, and `describePrivatePayment` the text that all Xian wallets show for it. `discoverMatRiCTPool({ rpcUrl })` reads the chain ID, pool ID and first block from the selected node, so the user needs no profile file. It trusts this node. When the wallet host can read the chi rate and the public balance, the review shows the fee in XIAN, and a payment that the public account cannot pay for stops before the proof.

A payment spends two notes. `spendable` in a balance is the largest amount that one payment can move. It is `"0"` for a single note. A deposit of `"0"` without a recipient adds the second note.

## Deploy Source

```ts
const result = await client.deployContract({
  name: "con_counter",
  source,
  signer,
  mode: "checktx",
  waitForTx: true,
});
```

`deployContract` and `submitContract` submit source. Validators compile and
persist canonical IR; the SDK does not submit executable deployment artifacts.

## Injected Wallets

Use the intended recipient’s address as `recipientAddress` and request approval through the injected browser wallet.

```ts
import { InjectedXianWallet } from "@xian-tech/provider";

const wallet = await InjectedXianWallet.waitForInjected({ timeoutMs: 1_000 });
const accounts = wallet ? await wallet.connect() : [];

await wallet?.sendCall({
  contract: "currency",
  function: "transfer",
  kwargs: { to: recipientAddress, amount: 5 },
});
```

Wallet implementations register with `registerInjectedXianProvider`. Discovery
uses the default `window.xian` namespace, a multi-provider registry, and the
`xian#initialized` event.

The provider supports account connection, prepared or intent-based
transactions, message signing, network switching, watched assets, and provider
events. The wallet remains responsible for approval policy and secret custody.

When preparing or sending a call after simulation, set the intent's
`expectedSender` to the account used in simulation. The wallet requires that
account to match its active signer. `InjectedXianWallet` checks
`capabilities.expectedSender` before forwarding a bound intent. If you use
the raw provider interface, verify that capability before sending.

## WalletConnect in Web Apps

`enableWalletConnect` from `@xian-tech/web-kit` adds wallets on the phone to a
site. Call it once before the app renders:

```ts
import { enableWalletConnect } from "@xian-tech/web-kit";

enableWalletConnect({
  projectId: "your-reown-project-id",
  name: "My app",
  network: () => client,
});
```

`useXianWallet` and the other helpers then talk to the wallet the user picks:
the extension or a phone. The site waits for the receipt of a phone's call
through `network()`, because the relay does not carry large answers. Offer a
way to disconnect, and allow `wss://relay.walletconnect.org` and
`https://verify.walletconnect.org` in your content security policy.

## Reads, Simulation, and Events

For native XIAN, `client.getBalance(address)` and `client.token().balanceOf(address)`
read committed `currency.balances` state and return zero for an absent entry.
Budget separately for the network fee when sending. Simulating
`currency.balance_of` with the same address as sender can show a lower balance
because the simulation reserves the fee before execution. Other tokens can
compute their own balances through `balance_of`.

An account without an entry has zero of any existing token. A contract that does
not exist or keeps no balances throws `TokenNotFoundError`. When the balance cannot
be read, for example from a busy node, the error of the failed read is thrown. Show
that balance as unknown, not as zero.

Public-key account identifiers use 64 lowercase hexadecimal characters.
`normalizeXianRecipient` from `@xian-tech/client` normalizes the case of a valid
64-hex recipient while preserving named identifiers. Generic transaction
arguments are serialized exactly; applications should normalize recipient
fields before displaying the final review and requesting a signature.

The client provides:

- node, nonce, state, source, IR, and contract metadata reads
- readonly calls and chi estimation
- explicit transaction building, signing, broadcast, and finality waiting
- contract and token convenience clients
- BDS-backed blocks, transactions, events, state history, and DEX candles
- node and dashboard WebSocket subscriptions
- experimental native XIAN payment and recovery support

Set `chiSupplied` explicitly for [native XIAN pool calls](/reference/chi-costs#native-private-payments).
The client rejects RPC simulation for these calls.

RPC calls work without a WebSocket. Both watcher transports use the global
`WebSocket` or the client's `webSocketFactory` option. Unsubscribing also
stops callbacks queued for that subscription. If the first socket cannot be
created, the watch call throws immediately. If a replacement socket cannot
be created or sending the subscription fails, the watcher calls `onError`
and retries after about half a second until it connects or you unsubscribe.
Reconnecting does not replay events missed during the interruption.

Use `client.watch.stateV2(key, listener)` for exact state keys from execution
receipts, or pass `{ match: "prefix" }` as the third argument for a literal
prefix. The listener receives the receipt's JSON value, including any numeric
wrappers. Use `onError` to handle subscription rejection. [Dashboard state
subscriptions](/api/websockets#receipt-based-state-subscriptions)

Indexed event `dataIndexed` and `data` are separate records: identifiers such as
NFT token IDs can be in `dataIndexed`, while values such as prices can be in
`data`. Both fields, and indexed transaction `payload`, accept the node's JSON
text or object representation and preserve large integers. Malformed or
non-object columns become `null`; `raw` retains the original row.
`getRecentEvents()` distinguishes an unavailable index (`available: false`)
from an available index with no events (`available: true`, empty `items`).

Use a safe integer for `afterId` when resuming an event stream. Every event
ID in the page must be greater than the cursor and the preceding ID. Keep
the previous cursor if the client rejects an invalid page.

For chain dates, `maybeDate` from `@xian-tech/web-kit` treats offset-free
contract timestamps as UTC, honors explicit offsets, and truncates microsecond
fractions to milliseconds.

Automatic send helpers reserve nonces per client, chain, and sender. An
ambiguous broadcast can quarantine that sender until the caller reconciles the
network state; handle `NonceReservationError` rather than forcing nonce reuse.
An `async` acknowledgment without CheckTx or finalization evidence also leaves
the nonce unresolved. Automatic sends resume once the committed nonce reaches
or passes the unresolved nonce. Use the transaction hash to check whether
the original call executed.

## Live event filters

Use `client.watch.events` with a `filters` object to subscribe directly to
the node. Replace `bob` with the exact recipient identifier.

```ts
import { XianClient } from "@xian-tech/client";

const client = new XianClient({ rpcUrl: "http://127.0.0.1:37000" });
const incoming = client.watch.events(
  { contract: "currency", event: "Transfer", filters: { to: "bob" } },
  (message) => console.log(message.data?.from, message.data?.amount),
  { onError: console.error }
);

// Call this when the view closes.
async function stop() {
  await incoming.unsubscribe();
}
```

Pass up to three indexed fields. For example, `filters: { from: "alice", to: "bob" }`
requires both values on the same transfer. Values may be strings, booleans,
safe integer numbers or `bigint`. Use canonical text for decimals such as
`"12.5"`. Fractional and unsafe numbers are rejected. The callback runs
once per matching event. Its `data` combines indexed and ordinary fields
as attribute strings. Handle node refusals with `onError`.

With `filters`, even `{}`, the SDK appends `/websocket` to `rpcUrl` and
requires exact contract and event names. Without a dashboard it also uses
that endpoint for exact events when `filters` is omitted. When `dashboardUrl`
is set, omit `filters` to use dashboard wildcard subscriptions. A reconnect
reuses the original query and does not replay missed events. See the
[node matching rules](/api/websockets#indexed-event-filters).

## Broadcast Modes

- `async`: return after broadcast
- `checktx`: wait for mempool validation
- `commit`: wait for block inclusion and return the execution receipt

Use `waitForTx: true` to poll for a receipt after `async` or `checktx`.
`admission` reports the observed CheckTx response as `"accepted"`,
`"rejected"`, or `"unknown"`. An acknowledgement, an RPC refusal before
CheckTx, or a duplicate report can leave admission unknown. A receipt can
confirm inclusion while admission remains unknown.
`submitted: false` indicates a refusal before CheckTx. `finalized` indicates
inclusion in a committed block. Check `receipt.success` for the execution outcome.

If a broadcast reply names a different transaction, the SDK raises
`RpcError` and leaves the outcome unresolved. Check the original transaction
using the local hash in `error.details.txHash` before sending again.

`client.getTx(hash)` queries the node's transaction index. A receipt must match
the requested hash and include a positive block height and an execution result.
If the index includes the submitted transaction, the SDK checks its bytes
against the requested hash. If the index cannot supply a complete receipt,
`client.waitForTx(hash)` can find a recently submitted transaction in
committed blocks. The scan starts within
the latest eight heights the node retains and follows new blocks until the
deadline. For older receipts, use a node with a transaction index covering
that history. A timeout alone does not establish the transaction's outcome.

Use a positive finite `timeoutMs` and a finite `pollIntervalMs` of zero or
more. The client checks receipt timing before broadcasting.

## Response size limits

The client reads every response up to `MAX_RESPONSE_BYTES` (32 MiB; set
`maxResponseBytes` in the client options) and throws `ResponseTooLargeError`
past it, including chunked bodies without a length and HTTP error bodies
read for JSON-RPC errors.

## Transaction encoding

Use the SDK's builder and signer together. The signer authorizes the canonical
payload. The SDK then encodes the [submitted transaction](/concepts/transaction-lifecycle#payload-and-signature).
Nested object keys are serialized in Unicode
code-point order, including numeric-looking keys. Own keys are preserved as data.
Use `bigint` for integers outside JavaScript's safe integer range; the SDK encodes
runtime wrappers recursively through nested arrays and objects.

## Persisting transaction identity before submission

`prepareTransaction(signedTransaction)` returns immutable `json`, `rpcHex`,
`rpcBase64`, and `txHash` strings. Decoding `rpcBase64` yields the exact bytes
the node stores and hashes. The SDK sends those bytes directly for strict
pool deposits, payments and withdrawals using [binary broadcast](/api/#binary-broadcast). Other
transactions use `rpcBase64` in the JSON-RPC `tx` parameter. Use `txHash`
for lookup regardless of transport.

Pass an asynchronous `onPreparedTransaction` callback to `client.sendTx()` to
persist these values before broadcast. The client awaits the callback. If
persistence fails, it does not broadcast and releases an automatic nonce
reservation. Store signed bytes in application-controlled storage and reconcile
by hash after a restart before creating another transaction.


## Related Pages

- [Browser Wallet](/tools/xian-wallet-browser)
- [WebSocket Subscriptions](/api/websockets)
- [BDS Indexed Queries](/api/bds)
- [Source repository](https://github.com/xian-technology/xian-js)
