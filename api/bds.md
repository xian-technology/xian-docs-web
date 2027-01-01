# BDS Indexed Queries

BDS is the optional Postgres-backed Blockchain Data Service. It indexes
finalized blocks and exposes history through node ABCI queries and the optional
GraphQL sidecar.

Use BDS for blocks, transactions, events, state history, token portfolios, DEX
candles, developer rewards, and applied state patches.
Use direct ABCI state queries for authoritative current values.

## Endpoints

```text
GET  http://<rpc>/abci_query?path=%22/bds_status%22
GET  http://<dashboard>:8080/api/abci_query/bds_status
POST http://<query-host>:5000/graphql
```

Replace `<rpc>` with the RPC host and port of an indexed node. The default development localnet runs without BDS. A disabled index can return `Unknown query path: bds_status`. The stack binds query services to loopback by default. Public query exposure
requires explicit opt-in and does not publish live RPC.

## Consistency

After each commit, BDS fetches missing blocks and execution receipts from
the node RPC in height order. Each block and its indexed rows commit together
in Postgres. On restart, BDS verifies the genesis digest and resumes after
the highest contiguous height. A native node also compares the indexed tip
with its finalized block and application hashes. If that block is just below
the retention floor, the first retained block supplies both predecessor hashes.
Indexed ABCI queries return an error until these checks pass. Use
`/bds_status` to diagnose indexing errors during startup.
On a fresh chain, the first native block must have an empty previous block ID
and name the configured genesis application hash as its parent. BDS checks
this before appending block 1 and before resetting an index to replay it.
Later RPC blocks must name the previous indexed block hash and its finalized
application hash. A mismatch stops the append and closes indexed ABCI reads
until verification succeeds.
For reindexing, the RPC source and any trusted comparison endpoint must
return nonnegative block heights as integers or decimal digit strings.
Check the status, block header and result heights before retrying a failed
checkpoint check.

If a transaction hash appears at a different block or position, BDS rolls
back the affected block. Verify the source history before retrying.

Keep direct PostGraphile access
private. Use the [public GraphQL proxy](/api/graphql#availability) to
enforce readiness. Its `/bds_readiness/<probe>` ABCI check binds a fresh
reader session to the verified database and uses an indexed tip lookup.
A transaction may be finalized before its indexed rows are visible.

High-signal `/bds_status` fields include:

| Field | Meaning |
| --- | --- |
| `worker_running` | whether the committed block follower is running |
| `db_status` | database and history check result, `ok` or `error` |
| `spool_pending_count`, `spool_total_bytes` | pending files on disk and their combined size |
| `index_ready` | whether indexed ABCI reads have passed the history checks, independent of lag |
| `current_block_height` | node height observed by BDS |
| `indexed.indexed_height` | highest contiguous indexed height |
| `height_lag` | number of blocks behind the node, floored at zero |
| `index_height_delta` | committed height minus indexed height, negative if the index is ahead |
| `alerts` | operator warnings and errors |

If a leftover spool file has malformed block metadata, spool inspection
reports the file and error. Compaction leaves the damaged file in place.

If the database has missing heights, BDS reports `db_status: "error"` and
an `index_history_gap` alert. Indexed height and lag are unavailable until
the index is rebuilt or restored from a contiguous snapshot.

For frequent monitoring, scrape the node's Prometheus metrics. Check
`xian_bds_metric{field="index_ready"}` alongside `db_ok`, `worker_running`
and `height_lag`. History verification can remain valid during a database
outage. Check database connectivity before relying on indexed reads.

The [MCP server](/tools/mcp-server) reports `available: false` when it cannot
read BDS status. In that case the indexer's health fields are unknown and
`node_catching_up` describes only the node. MCP can still list retained
blocks and look them up by height. Lookup by hash requires BDS.

BDS checks continuity when the follower starts and reads the indexed tip on
each metrics refresh. Use `/bds_status` for exact row counts or a fresh
continuity check. Periodic metrics omit the exact transaction count.

The `retained_history_margin_blocks` metric is the next required BDS height
minus the node's earliest retained height. Zero means the next block to index
is also the oldest block still available. A negative margin triggers
`index_history_pruned` and requires recovery from a snapshot or archive.
`indexed_time_lag_seconds` compares the indexed tip with the committed tip
using block timestamps, so an idle chain does not accumulate time lag.

For read-after-write behavior, wait for the indexed height to reach the
transaction's block or poll the indexed transaction path.

At height zero BDS indexes the genesis entries followed by any final reward
writes. Every later state change comes from one of three sources, named by
`origin_type` in the state history:

| `origin_type` | Source |
| --- | --- |
| `transaction` | The receipt of a transaction |
| `state_patch` | The changes of a governed state patch |
| `system` | The [block's system receipt](/api/#system-receipt): penalties, epoch rebalances, time records, patch and protocol-change records |

System changes of block `H` appear under the hash `SYSTEM_<H>`, after the
block's transactions and patches. Contract events of system calls, such as the
transfer of a slashed stake, have the same hash. Account nonces are not
indexed. Read `/get_next_nonce/<address>` from the node instead.

## Control characters in PostgreSQL

The ABCI query endpoints return the original strings. PostgreSQL cannot store
U+0000 in text or JSONB. Direct SQL and GraphQL clients see a reversible
encoding in projected strings, including state keys, event names, and JSON
object keys. U+0000 becomes U+0001 followed by the digit `0`. U+0001 becomes
U+0001 followed by the digit `1`. Encode filters the same way. To read JSON,
parse it first, then decode each string and key once. Literal backslashes
retain their usual meaning.

## Query Families

```text
# Blocks and transactions
/blocks/limit=50/offset=0
/block/<height>
/block_by_hash/<hash>
/tx/<tx_hash>
/txs_for_block/<height-or-hash>
/txs_by_sender/<address>/limit=50/offset=0
/txs_by_contract/<contract>/limit=50/offset=0

# Events
/events_for_tx/<tx_hash>
/events/<contract>/<event>/limit=50/offset=0
/events/<contract>/<event>/limit=50/after_id=<cursor>
/event_page/<selector_hex>/limit=50/after_id=<cursor>
/recent_events/limit=50/offset=0

# State and tokens
/state/<prefix>/limit=50/offset=0
/state_previous/<key>
/state_history/<key>/limit=50/offset=0
/state_for_tx/<tx_hash>
/state_for_block/<height-or-hash>
/token_contracts/limit=100/offset=0
/token_balances/<address>/limit=100/offset=0

# Specialized projections
/dex_candles/<market_id>/interval=5m/limit=100
/developer_rewards/<recipient_key>
```

Indexed queries accept slashes in state keys and prefixes, event names,
sender addresses and balance recipients. For paginated reads, append
both `limit` and `offset` when the last segment looks like an option.
For example, use `/txs_by_sender/team/limit=5/limit=100/offset=0` to
request up to 100 transactions from the sender `team/limit=5`.
Event queries also accept `after_id` in place of `offset`.

Pass `/block_by_hash/<hash>` as an ABCI query path on a node with BDS.
For a retained block's height, use the native RPC `/block?height=<height>`.

Use `after_id` for resumable event consumption and offset pagination for browsing.
Private XIAN wallets scan the committed native pool ledger.
For `/token_contracts` and `/token_balances`, `total` counts all matching
entries before pagination, including when the requested page is empty.

Addresses and recipient keys can contain slashes. For a raw balance query,
append all three options, as in
`/token_balances/team/limit=5/limit=100/offset=0/include_zero=false`.
This queries the address `team/limit=5` without treating its last segment as
a page size. The Python and JavaScript clients handle this for you.
`/developer_rewards/` takes the entire remaining path as the recipient key.

`/token_balances` reports the balance each token has stored. Tokens that credit
rewards later, such as the reflection token, can owe the account more. Call the
token's `balance_of` for the current amount.

### Filtered event pages

Use `/event_page` to resume a filtered subscription. Encode a JSON array
such as `["currency","Transfer",{"to":"bob"}]` as UTF-8, then hex-encode
those bytes for `<selector_hex>`. The decoded selector can use up to 32 KiB.
Pass up to three indexed names with exact string values or an empty object
for every occurrence. The node uses the [live matching rules](/api/websockets#indexed-event-filters)
on each event's indexed fields.

With `after_id=0`, begin at the oldest event. A positive cursor excludes that
ID and all earlier events. Omit `after_id` for the newest page in descending
order, for example to initialize a new subscription at the current tip.

The node scans up to `limit` events of the requested contract and event name
(1–1,000 per request). The response contains three fields.

| Field | Meaning |
|---|---|
| `items` | Only matching events, in scan order |
| `scanned_id` | Highest ID scanned, including nonmatches, or the input cursor (zero by default) if there were no rows |
| `full` | The scan reached the limit and another page may be available |

During forward replay, process every item successfully before saving
`scanned_id` as the next cursor. Continue while `full` is true even if
`items` is empty. This lets a sparse subscription pass long stretches of
unrelated activity. Keep a separate cursor for each subscription.

The Python and JavaScript clients reject forward pages with repeated or
out-of-order event IDs, IDs outside the scanned range or a full page that
fails to advance. On a page error, keep the last successfully processed
cursor and retry from there.

A fresh index assigns event IDs in committed order. A rolled-back indexing
attempt consumes no IDs, so replaying the same blocks preserves cursors.
Identify an event by transaction hash and event index before repeating any
side effects.

### Candle pages

`/dex_candles` returns chronological, nonempty OHLCV buckets using chain
time. Prices are token1 per token0. `start` is inclusive and `end` is
exclusive. Each query aggregates a limited window around the latest fill
before `end`. A page can contain fewer candles than the requested limit
even when older history exists.
The SDKs preserve fractional seconds in Python `datetime` and JavaScript
`Date` bounds to their respective microsecond and millisecond precision.

Use the response's `next_before` as the next request's `end` to walk back
through the market's history. Keep the same pair, interval and optional
`start`. Omit `offset` or pass `offset=0`. A nonzero offset returns an
error. Continue until the cursor is null, including after a short page.
The response also includes `indexed_height`. The Python SDK exposes the page through
`get_dex_candle_page` and JavaScript through `getDexCandlePage`. `list_dex_candles` and `listDexCandles` return the items for one page.
Both SDKs expose prices and volumes as exact decimal strings.

Transaction hashes are named `tx_hash` in raw/Python rows, `txHash` in
`xian-js`, and `hash` in the generated GraphQL transaction type.

## State Patches

When a governed patch changes contract source, BDS refreshes the source
and XSC001 token classification. It preserves the original submission
transaction and time.

Local inventory and scheduled-chain reads do not require BDS:

```text
/state_patch_bundles
/scheduled_state_patches/<height>
```

Historical applied-patch queries do:

```text
/state_patches/limit=50/offset=0
/state_patches_for_block/<height>
/state_patch/<patch_hash>
/state_changes_for_patch/<patch_hash>
```

## SDK Use

```python
from xian_py import Xian

with Xian("http://127.0.0.1:26657") as client:
    status = client.get_bds_status()
    tx = client.get_indexed_tx("<tx_hash>")
    events = client.list_events("currency", "Transfer", after_id=0)
```

For a separate GraphQL sidecar, set
`XianClientConfig(graphql_url="http://127.0.0.1:5000/graphql")` in the same
client. `get_dex_market_history(token_a, token_b)` then resolves the pair,
trades and candles in one request. Event browsing returns newest-first
results. Supplying `after_id` switches to ascending replay.

```ts
const status = await client.getBdsStatus();
const tx = await client.getIndexedTx("<tx_hash>");
const events = await client.listEvents("currency", "Transfer", { afterId: 0 });
```

## Query Guidance

- keep limits bounded
- prefer filtered routes over broad scans
- use the candle endpoint rather than aggregating swaps in every client
- monitor indexed height and alerts during recovery
- use an archival RPC source or imported BDS snapshot when local block history
  has been pruned
- avoid running a live writer and a reset/reindex against the same database

## Recovery and Backfill

Choose a source that retains the missing block range before starting a
rebuild. Pruned local history cannot reconstruct older indexed rows.

The database, snapshot, and RPC source must match the node's execution
policy. BDS stores the genesis SHA-256 alongside the initial balances
and verifies it on restart, reindex and snapshot export or import.
Changing allocations requires a separate index even if the chain ID
stays the same. Use a fresh database for a fresh chain. If the schema
is incompatible or the genesis digest is absent, restore a matching
snapshot or rebuild from retained history. Check the target database
and back it up before using `--reset`.

BDS records the policy in database metadata and checks the RPC
source's protected committed `__execution_policy` before backfill or a
reset. Initialize the index from the target chain or restore a matching
snapshot.

Run maintenance commands in the matching node runtime, with the prepared application home at `$NODE_HOME/app` and its BDS connection
settings available.
Stop the normal BDS writer while performing a manual reindex or import; keep
Postgres and the selected RPC source available.

To continue from the database's indexed height:

```bash
xian-bds-reindex --home "$NODE_HOME/app" --rpc-url http://127.0.0.1:26657
```

The default range starts after the indexed height and ends at the RPC source's
latest height. If the index is already at that height, reindexing checks the
stored block and application hashes against the source before reporting
success. If the index is ahead, check whether the selected RPC is stale
before considering a reset.

Use `--end-height` to stop earlier. `--start-height` must match
the next height the index needs. For a database with gaps, restore a verified
snapshot or use `--reset` to rebuild from the chain's initial height.
A reset replaces the BDS schema and preserves the local spool.

If the local node has pruned the required blocks, use
`xian-bds-reindex --home <app-home> --trusted-archive-rpc-url <url>` with an archive you operate
or administer. The archive must retain the requested history, match the
chain and execution policy, and share a verified committed checkpoint with
the local node. Archive replay stops at that checkpoint. The local writer can
index subsequent blocks once it resumes. This option explicitly trusts the
archive's older blocks and execution results. An ordinary `--rpc-url`
override compares each block and its results with the local node.

BDS snapshot format version 2 carries the execution policy. Import verifies
the archive and its indexed range before replacing the target schema.

A BDS snapshot provides another starting point:

```bash
xian-bds-snapshot --home "$NODE_HOME/app" export --output-path ./xian-bds-snapshot.tar.gz
```

Export builds the compressed archive beside the destination. By default it
refuses to overwrite a file, even one created during export. To replace a
snapshot, pass `--force` and allow space for both archives. The old file
stays available until compression finishes.

Use `xian-bds-snapshot --home <app-home> import --input-path <archive>` in the prepared maintenance
runtime. Import checks the snapshot checkpoint against the configured local
node. If the checkpoint has been pruned, pass `--expected-sha256 <digest>`
using the archive's SHA-256 from an independently trusted publisher.
The archive must carry chain and genesis identity that match the configured
node. If import fails, the previous index and spool are preserved.
Resume the writer afterward and verify that indexed height reaches the
committed head.

Runtime values retain their tagged JSON representation in BDS JSONB columns.
For example, contract sets and frozen sets keep their `__set__` or
`__frozenset__` envelope with codec `xian-set-1`, including after RPC backfill and snapshot restore. These collection envelopes are not token
balances and are not converted to SQL numbers. Transaction envelopes retain the
original transaction JSON separately from decoded runtime results.

A BDS snapshot contains indexed history. It does not replace the Xian
application state, certified consensus history, or validator configuration needed
for node recovery. Set a retention policy for each storage layer and periodically
restore a backup into an isolated environment to confirm it is usable.

## Related Pages

- [GraphQL](/api/graphql)
- [REST API](/api/rest)
- [Starting, Stopping and Monitoring](/node/managing)
