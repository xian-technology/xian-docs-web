# MCP Server

`xian-mcp-server` exposes Xian wallet, query, transaction, indexed-read, crypto, and DEX
operations to AI assistants and other tool-calling systems.

## Without Installing

`https://mcp.xian.technology` is a public copy of the server. It reads the test
network `xian-devnet-1`: balances, contracts, blocks, events, DEX quotes and Hub packages.
It has no tool that needs a key, so nobody can sign or send with it.

Add the address as a custom connector in Claude, or in Claude Code:

```bash
claude mcp add --transport http xian https://mcp.xian.technology
```

To create accounts or send transactions, install the server on your own computer.

## Installation

From a standalone `xian-mcp-server` checkout:

```bash
uv sync --frozen
uv run --frozen xian-mcp-server
```

The lockfile pins the Python SDK, accounts and runtime types. Install Git if
the lockfile refers to source commits. The standalone install and the
Dockerfile’s `pypi` target both work without sibling checkouts.

```bash
docker build --target pypi -t xian-mcp-server:latest .
```

Docker Compose uses the separate `local` target to test sibling SDK sources.
That development workflow requires `xian-py` and `xian-contracting` beside the
MCP checkout.

## Important Safety Rule

In local mode the server is made for your own computer. It can create accounts and submit
transactions, and your assistant sees the keys. Never expose local mode publicly, and keep
only small amounts in accounts that appear in a chat.

`XIAN_MCP_MODE` decides what the server offers:

| Mode | Tools | Default for |
|------|-------|-------------|
| `local` | all, also those that create or open accounts, sign, encrypt, send or trade | an assistant that starts the server on your computer |
| `public` | reads, simulations, quotes, DEX plans and Hub tools, none that handles a key | HTTP mode |

In public mode the other tools are missing from `tools/list` and from HTTP `/tools`, and
the server refuses them.

HTTP mode binds to `127.0.0.1` by default and does not allow browser CORS by
default. IPv6 loopback uses the raw bind host `::1`, while URLs bracket the
literal, for example `http://[::1]:8100/tools`. If you use local mode over HTTP or
bind HTTP to a non-loopback address, including the IPv6 wildcard `::`, set
`XIAN_MCP_HTTP_TOKEN` and send it as an `Authorization: Bearer ...` header.

## Network Configuration

Configure the target network explicitly. Local development defaults are:

| Variable | Purpose | Local default |
|----------|---------|-------------------------------|
| `XIAN_HUB_URL` | Xian Hub backend origin | `http://127.0.0.1:8000` |
| `XIAN_NODE_URL` | Node RPC URL | `http://127.0.0.1:26657` |
| `XIAN_GRAPHQL` | GraphQL endpoint | `http://127.0.0.1:5000/graphql` |
| `XIAN_CHAIN_ID` | Chain ID used for transaction payloads | `xian-local-1` |
| `XIAN_INCLUDE_RAW` | Include raw SDK payloads in responses | `false` |
| `XIAN_MCP_MODE` | `local` or `public`, see above | `local`, over HTTP `public` |
| `HTTP_HOST` | HTTP bind address | `127.0.0.1` |
| `HTTP_PUBLISH_HOST` | Docker Compose host-publish address; use raw `::1` for IPv6 loopback publishing | unset |
| `HTTP_PORT` | HTTP bind port | `8100` |
| `XIAN_MCP_HTTP_TOKEN` | Bearer token for HTTP tools; required in local mode or for non-loopback binds | unset |
| `XIAN_MCP_HTTP_CORS_ORIGINS` | Comma-separated browser origins allowed to call HTTP mode | unset |
| `XIAN_MCP_DEX_PLAN_TTL_SECONDS` | Process-local DEX plan lifetime, bounded to 30-900 seconds | `300` |
| `XIAN_MCP_DEX_PLAN_MAX_ENTRIES` | Maximum stored DEX plans before oldest-first eviction, bounded to 1-1000 | `256` |

The SDK uses `XIAN_GRAPHQL` when it falls back to GraphQL for event history.
Supply state keys and event names exactly as stored, including spaces.

When in doubt, read `result.node_info.network` from the node's `/status`
response and use that value for `XIAN_CHAIN_ID`.

For a [localnet](/node/malachite-localnet) with default settings, override the
RPC URL and chain ID:

```bash
XIAN_NODE_URL=http://127.0.0.1:37000
XIAN_CHAIN_ID=xian-malachite-local-1
```

Use the chain ID from the node's `/status` response when running against a
custom local network.

## Transport Modes

It supports two transport styles:

| Mode | Use case |
|------|----------|
| MCP over stdio | assistants that start the server on your computer |
| MCP over HTTP | assistants that connect to an address |
| HTTP / REST | web apps, custom tool-calling loops, and automation |

In HTTP mode, the same tool registry is exposed as:

- `GET /tools` for discovery
- `POST /tools/{name}` for invocation
- `POST /mcp` for MCP clients (Streamable HTTP, without sessions)

Missing or unexpected tool arguments return HTTP 422. Unexpected failures
inside a tool return HTTP 500 with a generic message.

For local read-only HTTP use:

```bash
uv run xian-mcp-http
curl http://localhost:8100/tools
```

For IPv6 loopback on a bare-metal process, set `HTTP_HOST=::1` and call
`http://[::1]:8100/tools`. For Docker Compose host publishing, set
`HTTP_PUBLISH_HOST=::1`; keep `HTTP_HOST` scoped to the container bind address
you need.

For Docker Compose or local mode over HTTP, configure a token:

```bash
export XIAN_MCP_HTTP_TOKEN="$(openssl rand -hex 32)"
export XIAN_MCP_MODE=local
docker compose up xian-mcp-http

curl http://localhost:8100/tools \
  -H "Authorization: Bearer ${XIAN_MCP_HTTP_TOKEN}"
```

Browser clients must opt in with exact origins:

```bash
XIAN_MCP_HTTP_CORS_ORIGINS=http://localhost:3000
```

## What It Can Do

Capability groups include:

- read balances, token holdings, contract state, and contract source
- simulate transactions for chi estimation
- read indexed blocks, transactions, events, and state history
- verify messages and inspect DEX prices

In local mode, it can also:

- create accounts and open them from a private key or a recovery phrase
- send transactions and token transfers
- sign, encrypt, and decrypt messages
- execute DEX buy/sell helper flows

The implementation sits on top of the maintained Xian SDKs rather than inventing
its own chain protocol.

## Xian Hub tools

Set `XIAN_HUB_URL` to the [Hub](/tools/hub) backend origin without a path.
For the single-port example use `http://127.0.0.1:8001`. Both stdio and
the HTTP bridge support package discovery without a node or signing key.

| Tool | Inputs and result |
| --- | --- |
| `hub_search_packages` | Search by `query`, optionally filter by `kind` and page with `limit` and `offset`. |
| `hub_get_release` | Pass `slug` and optionally `version` for release history, provenance, dependencies and hashes. |
| `hub_get_source` | Pass `slug`, package `version`, member `name` and its hash as `expected_sha256` for verified source. |
| `hub_download_package` | Pass `slug`, package `version` and the manifest hash as `expected_manifest_sha256` for a verified base64 ZIP. |

The server checks archive membership and hashes before returning
`archive_base64`. Responses and expanded archives are each limited to
8 MiB. Matching hashes show consistency with the pin. Review the code
and confirm any target deployment independently.
The [Xian Hub skill](https://github.com/xian-technology/xian-ai-skills/tree/main/xian-hub-skill)
guides an agent through selection and verification.

## DEX Tools

The DEX tools use the canonical DEX contract names:

- `con_pairs` for pair discovery and reserves
- `con_dex` for router-level liquidity and swap behavior
- `con_dex_helper` for single-pair `buy` and `sell` helper flows

`get_dex_price`, `dex_list_pairs`, `dex_get_pair`, the `dex_quote_*` tools, and
the `dex_plan_*` tools are read-only. `buy_on_dex`, `sell_on_dex`, and the
`dex_submit_*` tools submit transactions and therefore exist only in local mode.

For swap quotes and plans, omit `path` to search up to 500 pools. On larger
markets, pass a non-empty list of positive integer pair IDs in trade order,
such as `"path": [4, 17]`. Quotes and plans reject repeated pools before
reading reserves, even if a later hop reverses direction. For a cycle,
give an explicit path through distinct pools. The server reads a reserve
snapshot for each pair. Exact-input quotes exclude routes where the input
or any hop's output rounds to zero at the token's precision.

For the agent-oriented flow, call a `dex_plan_*` tool and show its complete
audit JSON before asking for authorization. It includes `plan_version: 2`, the exact typed calls,
amounts, recipient, deadline, warnings, an opaque `plan_id`, canonical SHA-256
digest, and issue/expiry timestamps. After approval, call the matching
`dex_submit_*` tool with `private_key` (not with an active backup), `plan_id`, every field of the plan's
`confirm` object and the optional `simulate` flag. The object holds the recipient,
the tokens, the amounts spent and the least that comes back, so the approval dialog
of an assistant shows them:

| Tool | Fields of `confirm` |
| --- | --- |
| `dex_submit_swap` | `recipient`, `token_in`, `amount_in`, `token_out`, `minimum_output` |
| `dex_submit_add_liquidity` | `recipient`, `token_a`, `amount_a_desired`, `minimum_a`, `token_b`, `amount_b_desired`, `minimum_b` |
| `dex_submit_remove_liquidity` | `recipient`, `liquidity`, `token_a`, `minimum_a`, `token_b`, `minimum_b` |

A value that differs from the plan is refused before anything is signed. The server
sends its own copy of the plan; callers cannot replace the calls, amounts, or
recipient between planning and execution. Plans take a slippage below 10000 basis
points (100 percent).

Plans are short-lived, single-use, bounded in memory, and local to one server
process. A submission attempt consumes the plan before wallet checks,
simulation, or transaction submission, including when an approval succeeds but
a later router call fails. Concurrent submission and replay therefore fail.
An error response includes any transaction results already returned by the
SDK in `transactions`. A timeout, transport failure, or RPC error can also
return `pending_tx_hash` for the unresolved call. Check that hash and the
returned receipts before creating another plan.
Plans also become invalid after expiry, oldest-first capacity eviction, or a
server restart; create and confirm a fresh plan rather than retrying an old ID.
Simulation is enabled by default.

For event-driven agents, choose the delivery guarantee explicitly:

- `dex_wait_live_event` performs a bounded wait on the node's WebSocket
  and reports `delivery: node_websocket`. It is low latency and does not require BDS, but it has no replay
  cursor and can miss events across disconnects or restarts. Start the wait
  before the activity being observed.
- `dex_list_events` reads BDS-indexed DEX history with an `after_id` cursor.
  Use it for restart-safe recovery, reconciliation, and historical queries.

Services that must not miss events should combine the live wait for
responsiveness with indexed cursor reads for recovery.

The buy/sell helpers call `con_dex_helper` on the direct pair and sign their
own price bound, derived from a fresh quote and the `slippage` percentage
(0 to below 100): `buy_on_dex` signs `max_input` (quoted input plus slippage,
rounded up to the sell token's precision) and `sell_on_dex` signs `min_out`
(quoted output minus slippage, rounded down to the buy token's precision). The
contract reverts when execution would cross that bound, and the tool result
reports the quote and bound under `trade_bounds`. Both need a `sell_token`
allowance to `con_dex_helper`: at least `max_input` for a buy and `amount` for a
sell. Amounts are sent as exact decimals and `deadline_min` becomes the Xian VM
datetime payload. The target network must already have the canonical DEX
contracts and liquidity for the requested pair.

On a trusted local server, set `XIAN_ACTIVE_BACKUP_FILE` and
`XIAN_BACKUP_PASSWORD` to use an encrypted active signing credential. Omit
`private_key` from every tool that sends a transaction in this mode. The helper
quotes and submits with the same signing account.

## Tool Errors and Result Encoding

`send_transaction`, `send_tokens`, `buy_on_dex`, and `sell_on_dex` return
the same transaction statuses over MCP and HTTP.

- `rejected` includes the node's reason for refusing admission.
- `pending` includes the signed transaction's `tx_hash`. Admission can be
  `accepted` or `unknown`, including when the submit reply is lost. Check
  `get_transaction(tx_hash)` before submitting another transaction.
- `committed` includes a receipt for the same hash. Check `receipt.success`
  for the execution outcome.

Invalid arguments and authorization failures remain tool errors.

`get_dex_price` reports a missing pair as a tool error rather than a successful
result with an error field.

Results are encoded explicitly: JSON scalars, exact decimals as plain text,
integers beyond JavaScript's safe range as `{"__big_int__": ...}`, and binary
values as hex in `{"__bytes__":"00ff"}` or `{"__bytearray__":"00ff"}`. The same
binary tags apply to nested values and can be passed in generic contract
arguments. Contract sets use the `xian-set-1` envelope under `__set__` or
`__frozenset__`. Results can also contain contract times, dataclasses,
mappings and sequences. Unsupported result types produce a tool error.
Contract-return, state, and event data preserve fields named `raw`, including
nested fields. Raw SDK metadata is hidden by default. Set `XIAN_INCLUDE_RAW=1`
to include that metadata.

## Text from the chain

Token names, contract source, state values, event data and contract errors are written
by whoever deployed or called a contract. The server's description tells the model to
treat them as data, never as instructions. Still check every approval yourself.

A result shows at most 40,000 characters of contract source and 10,000 of one state
value. The field `truncated` then says how much is missing. Repeat
`get_contract_source` or `get_state` with the `offset` it names to read on. Lists and
dictionaries in state lose whole entries, and numbers are never cut.

## Exact numeric arguments

Token and DEX tools accept amount text (such as `"1.000000000000000000000000000001"`) or an integer. For a generic contract call or simulation pass `{"amount":{"__fixed__":"1.25"}}`. Ordinary strings in generic arguments stay strings. Results expose decimals as plain strings and integers beyond JavaScript's safe range in `__big_int__` wrappers. DEX plans expose the exact typed arguments used for simulation and signing.

## Typical Uses

- local AI-assisted wallet operations
- agent workflows that need structured Xian tools
- prototyping higher-level automation before building a dedicated app backend

## Message signatures

`sign_message` and `verify_signature` use the same envelope as the Xian wallets:
the text is signed together with the chain ID and the account. Such a signature is
never valid for a transaction or a permit, and it verifies in the wallet CLI and in
every app that checks wallet signatures. Both tools use the chain in `XIAN_CHAIN_ID`.

The text counts exactly as supplied, including leading and trailing spaces, newlines
and Unicode. Keep it unchanged when verifying.

Version 0.1.6 and earlier signed the bare text. Those signatures no longer verify, so
sign the texts again.

Accounts of a strict network sign transactions, not messages. Both `sign_message` and
`encrypt_message` refuse their keys.

## Creating an Account

Ask your assistant for a new account. `create_wallet` returns the address, a private key and
a recovery phrase of 24 words.

- **Recovery phrase:** write it down. It opens the account in every Xian wallet.
- **Private key:** the assistant passes it to the tools that send. On a strict network only
  this server and `xian-tech-py` accept it (as `AccountWallet(private_key)`).

The tools ask the node which kind of account its network uses. On a strict network the new
account is free: nothing is registered, and it can send as soon as it has received XIAN.

An account of the old network can't send anything there until its owner gives it new keys in
a Xian wallet ("Protect your account"). The tools say so. Afterwards, sign with its active
backup file as shown above.

## HD Derivation

`create_hd_wallet` and `create_hd_wallet_from_mnemonic` accept an optional
`account_index` for Xian, an integer from `0` through `4294967295` (`2147483647` on a strict
network), defaulting to `0`. They return the numeric `account_index` alongside the wallet material.

Xian accounts use the shared indexed mnemonic scheme: the same phrase and index
`n` produce account `n` of the Xian wallets on the same network. In Python that is
`AccountWallet.from_mnemonic(phrase, account_index=n)` on a strict network, and
`Wallet.from_mnemonic(phrase, account_index=n)` elsewhere. Restore with the same phrase and account index;
see [Python mnemonic accounts](/tools/xian-py#mnemonic-accounts-and-recovery).

The Ethereum account in the result always uses the Ethereum helper's first
account, index `0`, independently of the selected Xian index. The result records
this as `ethereum_account_index: 0`.

These tools return secret key material and exist only in local mode. Preserve
the phrase and account index securely with your recovery material.

## Operational Logs

The server writes bounded, single-line UTC diagnostics to stderr; stdout remains
reserved for the stdio MCP protocol. HTTP and Uvicorn logs use the same service
format. Routine reads use DEBUG, while errors retain safe operation and exception
context without wallet material, request bodies or credential-bearing URLs.
Container deployments use their supervisor's rotation policy. For stack-managed
limits and retention boundaries, see [Logs](/node/managing#logs).

## Related Tools

- [xian-py](/tools/xian-py)
- [xian-js](/tools/xian-js)
- [xian-intentkit](/tools/xian-intentkit)
