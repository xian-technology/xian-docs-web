# APIs & Interfaces

Use the native node RPC for submission, committed blocks and receipts, and
current application queries. The RPC keeps CometBFT-shaped methods and result
fields for existing Xian clients. Supported reads include `status`, `block`,
`block_results`, `commit`, `tx`, and `abci_query`. The client broadcast methods
remain `broadcast_tx_async`, `broadcast_tx_sync`, and `broadcast_tx_commit`.
Use the native committed feed or BDS for event history and filtered search.

## Native XIAN private pool queries

Use the node's JSON-RPC `abci_query` on a trusted, synchronized node. `/matrict/status` returns the enabled flag, suite, chain and pool IDs, committed height and app hash, and note and spent-serial counts. `/matrict/notes/start=0/limit=16` returns an append-only slice of public notes and encrypted delivery records. `/matrict/serials/start=0/limit=128` returns spent serials. For a consistent scan, capture the starting counts and stop at those counts. Wallets confirm the pinned chain and pool identity before processing data. The page responses rely on the trusted RPC. [Private XIAN payments](/concepts/private-xian)

## Malachite committed history

Poll `GET /committed_blocks?after_height=0&limit=1` on an archival node to read
blocks and their execution receipts from height 1. Save `next_after_height`
after processing each page and resume from that value after a disconnect.
At the tip, set `wait_ms` to long-poll for the next block. Requests allow up to
four blocks per page and a wait of up to 10 seconds. An omitted cursor starts
at the tip. An empty page leaves the cursor unchanged. Each entry contains
`block_id`, `block`, and `block_results` for the same durably published block.
Receipts follow transaction order within that block.

The response includes `earliest_height` and `latest_height`. A replica that
has [pruned history](/node/pruning#malachite-replica-retention) rejects a cursor
that would request blocks below its earliest retained height. Resume at the
same saved cursor against an archival node to recover the missing history.
Check the response's `chain_id` before advancing a saved cursor after changing
endpoints.

`GET /commit?height=H` returns the header and the native certificate for a
committed block. Malachite returns the base64 certificate in
`signed_header.commit.malachite.certificate`. Use your synchronized node as
the source of the projected JSON header. `header.app_hash` is the hexadecimal
input state root at H. The result root at H appears in the header at H+1
and in `block_results.app_hash` as base64 in the committed history response.
The certificate uses the native Malachite wire format. CometBFT light-client
verification requires the CometBFT protocol.

## Main Surfaces

| Surface | What it is for |
|---------|-----------------|
| Node RPC | canonical node RPC for blocks, tx broadcast, tx lookup, and ABCI query |
| ABCI query paths | current contract state, contract metadata, simulation, and optional indexed reads |
| BDS indexed queries | optional ABCI query paths for indexed blocks, transactions, events, state history, token portfolios and patch history |
| dashboard REST | optional convenience API for explorer and operator UX |
| dashboard WebSocket | optional real-time subscriptions for dashboards, dapps, and monitors |
| Xian app metrics | Prometheus metrics for runtime, execution, and BDS health |
| Consensus metrics | Prometheus or OpenMetrics for consensus and networking health |
| GraphQL | optional PostGraphile layer over the BDS Postgres database |

```mermaid
flowchart TD
  App["Wallets, SDKs, dapps, services"]
  RPC["Node RPC"]
  ABCI["ABCI query paths"]
  Node["xian-abci node process"]
  Dashboard["Dashboard REST + WebSocket :8080"]
  BDS["BDS Postgres index"]
  GraphQL["GraphQL / PostGraphile :5000"]
  Metrics["Prometheus metrics"]

  App --> RPC
  App --> Dashboard
  App --> GraphQL
  RPC --> ABCI
  ABCI --> Node
  Dashboard --> RPC
  Node -->|finalized blocks| BDS
  BDS --> GraphQL
  ABCI -->|indexed reads when BDS enabled| BDS
  Node --> Metrics
```

The canonical path is always RPC plus ABCI query against the node itself.
The dashboard proxies that same surface for convenience, and the indexed
surfaces (BDS-backed ABCI reads, GraphQL) are derived views fed from
finalized blocks.

## Which Surface To Use

Use the canonical node surfaces when correctness matters most:

- Node RPC for block and transaction lifecycle work
- ABCI query for current state and core Xian queries

The current-state ABCI path `/evidence_policy` reports schema version 1, the
committed `height`, `app_hash`, exact `last_block_nanos`, and the full effective
evidence limits triple (`max_age_num_blocks`, `max_age_duration` in nanoseconds and
`max_bytes`) evaluated at that timestamp. Integer fields are decimal strings,
except `schema_version`.
It accepts no path arguments. This reports committed application metadata;
the query response alone is not an independent proof of a checkpoint. See
[Slashing and Evidence](/node/staking#slashing-and-evidence).

Use optional convenience surfaces when you want ergonomics:

- dashboard REST for explorer/operator UIs
- dashboard WebSocket for live block and event subscriptions
- BDS indexed queries for bounded history reads through ABCI query
- GraphQL for richer indexed queries over BDS data

## Exposure Model In The Maintained Stack

The [native Malachite deployment](/node/#fresh-malachite-network) binds
validator RPC and the optional dashboard to loopback. Use a replica for
client traffic and archival history. The native metrics listener, when
enabled, binds to the node's private peer interface.

Choose exposure separately for node RPC, query and dashboard services, and
metrics. Limit network access and apply request budgets on the selected
replica. [Native bind addresses](/node/configuration#public-exposure)

## Current-State Vs Indexed Reads

Keep this split clear:

- raw current-state queries are authoritative immediately after finalization
- BDS-backed indexed reads are derived from finalized blocks and may lag briefly
  while catch-up is running
- GraphQL inherits that same indexed-read behavior because it sits on top of
  BDS

## Typical Patterns

- use RPC + ABCI query from wallets and SDKs
- use dashboard APIs for explorer pages and operator dashboards
- use [BDS indexed queries](/api/bds) or GraphQL for analytics and history-heavy UIs
- use Prometheus metrics for alerting and fleet monitoring

## Examples

The first validator in a default [localnet](/node/malachite-localnet#start-four-validators)
uses port 37000. The optional dashboard uses port 8080.

```bash
export XIAN_NODE_URL=http://127.0.0.1:37000
curl --fail "$XIAN_NODE_URL/status"
curl --fail --get "$XIAN_NODE_URL/abci_query" \
  --data-urlencode 'path="/get/currency.balances:alice"'
curl --fail "$XIAN_NODE_URL/committed_blocks?after_height=0&limit=1"
curl --fail http://127.0.0.1:8080/api/status
```

Use the reported RPC URL if you select a localnet port offset. Bracket IPv6
literals in URLs, for example `http://[::1]:37000/status`.
