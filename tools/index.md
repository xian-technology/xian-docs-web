# SDKs & Tools

Use the [local contract runtime](/getting-started/dev-environment#contract-only-setup)
for isolated tests. To interact with a chain, use the URL from
[localnet status](/node/malachite-localnet) and choose a tool below.

## Core SDKs And Apps

| Tool | Main use |
|------|----------|
| [xian-cli](/tools/xian-cli) | operator CLI plus JSON-first wallet, query, and transaction automation |
| [WebAssembly VM](/tools/vm) | deploy and call contracts offline in JavaScript or TypeScript |
| [xian-js](/tools/xian-js) | TypeScript client, provider contract, and browser integration |
| [xian-wallet-cli](/tools/xian-wallet-cli) | terminal wallet with encrypted accounts, transaction review, and agent signing grants |
| [xian-wallet-browser](/tools/xian-wallet-browser) | browser wallet extension and injected provider |
| [xian-wallet-mobile](/tools/xian-wallet-mobile) | mobile wallet application |
| [xian-py](/tools/xian-py) | Python client, watchers and indexed reads |
| [NFT client](/tools/nft-client) | mint image files as pixel art from the command line or Python |
| [xian-intentkit](/tools/xian-intentkit) | agent-facing automation stack for Xian-native workflows |
| [xian-dex-automation](/tools/xian-dex-automation) | deterministic DEX event automation service for rule-based trades |

## Developer Productivity Tools

| Tool | Main use |
|------|----------|
| [Playgrounds](/tools/playground) | browser dapp example plus the dedicated contract playground |
| [Xian Hub](/tools/hub) | product releases, reusable contracts, source downloads and Playground links |
| [Linter](/tools/linter) | static validation for contract source before deployment |
| [MCP Server](/tools/mcp-server) | local AI-assistant bridge for wallets, reads, submissions, and DEX flows |
| [Browser IDE](/tools/ide) | edit, simulate and deploy through a wallet |

## Solana bridge

The optional bridge service connects a configured Xian network to Solana. It requires a running operator and configured token pairs. Its operator holds the
origin asset and controls minting and burning on the wrapped side. Each transfer
locks in the fee, exchange ratio, destination token, origin and mint
precision. The service calculates
`(amount received - fee) * ratio` exactly, then rounds down to the destination
token’s smallest unit. A request must pay out at least one unit. Send the
amount as a plain decimal string when constructing JSON with JavaScript.
Every transfer request needs an `Idempotency-Key` header of at most 128
characters that does not contain `|`. A retry with the same token, exact amount,
recipient, and original refund address returns the same transfer while it is
open. A changed request or a finished transfer returns `409`. An omitted or
`null` refund address means no address was supplied.

Deposit the quoted amount. Before moving or burning source tokens, the bridge
rechecks the minimum deposit, enforces the quote and per-transfer limits, reserves rolling daily capacity,
and reserves liquidity for transfers paid from a destination wallet.
A resumed native XIAN transfer excludes fee top-ups from the original deposit.
For SOL payouts the worker checks the actual amount against the recipient's
account status, including the minimum needed to open a new account.
A deposit that requires a refund stays at its deposit address for operator
review.

If a token pairing changes, settlement stops for operator review. Before
changing mappings, pause workers and reconcile older open transfers against
their original pairs. Apply `alembic upgrade head` before restarting
workers that use PostgreSQL.

Set `XIAN_CHAIN_ID` explicitly for the bridge's signing context, or let the
service discover it from `/status` at the configured Xian RPC. Discovery uses
`result.node_info.network` and does not require downloading the genesis file.

On a policy 2 network, Xian-origin deposits are disabled by default.
Operators must pin the chain ID and policy, register the bridge account,
[provision and verify one-time hybrid deposit accounts](https://github.com/xian-technology/xian-bridge#provisioning-one-time-policy-2-deposit-addresses)
and opt in with `BRIDGE_XIAN_HYBRID_DEPOSITS=1`. The API returns HTTP 503
if the pool is empty or custody cannot be verified. Use the same idempotency
key when retrying a request. Send funds only to the address returned for that
transfer. The worker funds registration and checks the committed account
before sweeping, burning or refunding a deposit.

A Xian payout counts as dropped only when its nonce was consumed by a committed
block that does not contain it. The bridge proves this by reading the blocks
between the last height where the nonce was still open and the first where it
was consumed, never from the node's transaction index, and requires two such
observations at least 30 seconds apart before the payout is treated as
dropped. Incomplete Xian nonce or block replies and malformed Solana
signature history cannot establish a drop.

Use a supported `BRIDGE_SOLANA_CONFIRMATION_COMMITMENT` and distinct RPC
URLs. Set the required observer count between zero and the number of
configured independent observers, inclusive.

On Malachite, a full transaction pool or an ambiguous admission response
leaves the exact signed payout pending. The bridge checks for its receipt
before rebroadcasting. Only a definitive CheckTx refusal on the first send
can retire a payout without a receipt or drop proof. After a crash mid-send or
a refused rebroadcast, the bridge waits for that evidence before allowing a
replacement. If pruning removed a block needed to prove that the payout was
dropped, point the bridge at an archival node that retains it.

[Bridge setup, supported tokens and refund workflow](https://github.com/xian-technology/xian-bridge#readme)
