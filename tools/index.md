# SDKs & Tools

Xian ships tooling for three distinct jobs:

- building and testing contracts
- integrating applications and wallets
- operating higher-level services around a Xian network

## Core SDKs And Apps

| Tool | Main use |
|------|----------|
| [xian-cli](/tools/xian-cli) | operator CLI plus JSON-first wallet, query, and transaction automation |
| [xian-js](/tools/xian-js) | TypeScript client, provider contract, and browser integration |
| [xian-wallet-cli](/tools/xian-wallet-cli) | terminal wallet with encrypted accounts, transaction review, and agent signing grants |
| [xian-wallet-browser](/tools/xian-wallet-browser) | browser wallet extension and injected provider |
| [xian-wallet-mobile](/tools/xian-wallet-mobile) | mobile wallet application |
| [xian-py](/tools/xian-py) | Python client, watchers and indexed reads |
| [xian-intentkit](/tools/xian-intentkit) | agent-facing automation stack for Xian-native workflows |
| [xian-dex-automation](/tools/xian-dex-automation) | deterministic DEX event automation service for rule-based trades |

## Solana bridge

The bridge moves supported tokens between Solana and Xian. Its operator holds the
origin asset and controls minting and burning on the wrapped side. Each transfer
locks in a fee and exchange ratio. The service calculates
`(amount received - fee) * ratio` exactly, then rounds down to the destination
token’s smallest unit. A request must pay out at least one unit. Send the
amount as a plain decimal string when constructing JSON with JavaScript.
Every transfer request needs an `Idempotency-Key` header of at most 128
characters that does not contain `|`. A retry with the same token, exact amount,
recipient, and original refund address returns the same transfer while it is
open. A changed request or a finished transfer returns `409`. An omitted or
`null` refund address means no address was supplied.

Deposit the quoted amount. Before moving or burning source tokens, the bridge
enforces the quote and per-transfer limits, reserves rolling daily capacity,
and reserves liquidity for transfers paid from a destination wallet.
A deposit that requires a refund stays at its deposit address for operator
review.

Set `XIAN_CHAIN_ID` explicitly for the bridge's signing context, or let the
service discover it from `/status` at the configured Xian RPC. Discovery uses
`result.node_info.network` and does not require downloading the genesis file.

A Xian payout counts as dropped only when its nonce was consumed by a committed
block that does not contain it. The bridge proves this by reading the blocks
between the last height where the nonce was still open and the first where it
was consumed, never from the node's transaction index, and requires two such
observations at least 30 seconds apart before the payout is treated as
dropped.

On Malachite, a full transaction pool or an ambiguous admission response
leaves the exact signed payout pending. The bridge checks for its receipt
before rebroadcasting. If pruning removed a block needed to prove that the
payout was dropped, point the bridge at an archival node that retains it.

[Bridge setup, supported tokens and refund workflow](https://github.com/xian-technology/xian-bridge#readme)

## Developer Productivity Tools

| Tool | Main use |
|------|----------|
| [Playgrounds](/tools/playground) | browser dapp example plus the dedicated contract playground |
| [Contracting Hub](/tools/hub) | curated contract catalog, inspection, ratings, and Playground links |
| [Linter](/tools/linter) | static validation for contract source before deployment |
| [MCP Server](/tools/mcp-server) | local AI-assistant bridge for wallets, reads, submissions, and DEX flows |

## Common Install Paths

TypeScript / browser tooling:

See the [TypeScript SDK source installation](/tools/xian-js).

Python application SDK:

See the [Python SDK source installation](/tools/xian-py#install).

For node operations and scriptable chain queries, use [xian-cli](/tools/xian-cli#install).
For account custody, transaction review, and agent approvals, install the
[Xian Wallet CLI](/tools/xian-wallet-cli#install).

Local contract runtime and testing:

Use the V2 source checkout and environment described in [Contract-only setup](/getting-started/dev-environment#contract-only-setup). Run the examples with its `uv run` command.

## How To Choose

- use `xian-tech-contracting` when you are writing or testing contracts
- use `xian-cli` when you want shell-first automation or operator workflows
- use `xian-py` or `xian-js` when you are building apps, services, wallets, or
  library-level integrations
- use the wallet and SDK for experimental [private XIAN payments](/concepts/private-xian)
- use `xian-dex-automation` when a DEX rule should execute predictably without
  an AI model deciding the action
- use the hub, playground, or MCP server when you want a higher-level developer
  surface instead of starting from raw SDK calls

## Browser IDE

The [Browser IDE](/tools/ide) provides contract editing, compiler checks,
simulation, and wallet-based deployment.
