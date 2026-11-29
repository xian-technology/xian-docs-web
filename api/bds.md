# BDS Indexed Queries

BDS is the optional Postgres-backed Blockchain Data Service. It indexes
finalized blocks and exposes history through node ABCI queries and the optional
GraphQL sidecar.

Use BDS for blocks, transactions, events, state history, token portfolios, DEX
candles, shielded wallet feeds, developer rewards, and applied state patches.
Use direct ABCI state queries for authoritative current values.

## Endpoints

```text
POST http://<rpc>:26657/abci_query?path="/bds_status"
GET  http://<dashboard>:8080/api/abci_query/bds_status
POST http://<query-host>:5000/graphql
```

The stack binds query services to loopback by default. Public query exposure
requires explicit opt-in and does not publish live RPC.

## Consistency

After each commit, BDS fetches missing blocks and execution receipts from
CometBFT RPC in height order. Each block and its indexed rows commit together
in Postgres. On restart, the last indexed height determines where to resume.
A transaction may be finalized before its indexed rows are visible.

High-signal `/bds_status` fields include:

| Field | Meaning |
| --- | --- |
| `worker_running` | index worker state |
| `current_block_height` | node height observed by BDS |
| `indexed.indexed_height` | highest contiguous indexed height |
| `height_lag` | difference between node and indexed height |
| `alerts` | operator warnings and errors |

For read-after-write behavior, wait for the indexed height to reach the
transaction's block or poll the indexed transaction path.

The state projection is built from transaction receipts and configured state
patches. System-only keeper, penalty and liveness writes are outside that
projection. An indexed height equal to the node height, zero reported lag, or a
completed reindex therefore does not make those system-derived fields current.
This is the indexing boundary even when BDS is healthy.

Use direct ABCI contract/state reads for checkpoint readiness, resolved position
start times, pending-unbond anchors and claim maturity. Use BDS for the supported
indexed history; reindexing does not add transitions absent from its inputs.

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
# Historical wallet feeds only
/shielded_output_tags/<tag>/limit=50/after_id=<cursor>/kind=sync_hint
/shielded_wallet_history/<tag>/limit=50/after_note_index=<cursor>/kind=sync_hint
```

Use `after_id` for resumable event consumption and `after_note_index` for
historical shielded wallet recovery. Current private XIAN wallets scan the committed native pool ledger. Offset pagination is intended for browsing.
For `/token_contracts` and `/token_balances`, `total` counts all matching
entries before pagination, including when the requested page is empty.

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
`get_dex_candle_page` and JavaScript through `getDexCandlePage`. Existing
`list_dex_candles` and `listDexCandles` return the items for one page.
Both SDKs expose prices and volumes as exact decimal strings.

Transaction hashes are named `tx_hash` in raw/Python rows, `txHash` in
`xian-js`, and `hash` in the generated GraphQL transaction type.

## State Patches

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

The V2 index uses BDS database schema version 8. The database, snapshot, and RPC source must use the same execution
policy as the node: execution revision `xvm-execution-16`, gas schedule
`xvm-gas-7`, bytecode `xvm-2`, and set codec `xian-set-1`. BDS records this policy
in database metadata and checks the RPC source's protected committed
`__execution_policy` value before backfill or a reset. The RPC `/genesis` response
does not include Xian's custom application genesis fields. A
missing or different policy is rejected. Initialize the index from the target
chain or restore a snapshot with its matching execution policy.

Run maintenance commands in the matching node runtime, with the intended
node home mounted at `~/.cometbft` and its BDS connection settings available.
Stop the normal BDS writer while performing a manual reindex or import; keep
Postgres and the selected RPC source available.

To continue from the database's indexed height:

```bash
xian-bds-reindex --rpc-url http://127.0.0.1:26657
```

The default range starts after the indexed height and ends at the RPC source's
latest height. `--start-height` and `--end-height` select an explicit range.
`--reset` deletes the BDS schema and local spool before rebuilding; reserve it
for a deliberate full rebuild with the required history available.

BDS snapshot format version 2 carries the execution policy. Snapshot import checks policy, table files,
row counts, and encoded runtime values before resetting the target schema;
export refuses incompatible database metadata.

A BDS snapshot provides another starting point:

```bash
xian-bds-snapshot export --output-path ./xian-bds-snapshot.tar.gz
```

Use `xian-bds-snapshot import --input-path <archive>` in the prepared maintenance
runtime to restore it. The import checks the snapshot against the configured
RPC source. Resume the writer afterward and verify that indexed height reaches the committed head.

Runtime values retain their tagged JSON representation in BDS JSONB columns.
For example, contract sets and frozen sets keep their `__set__` or
`__frozenset__` envelope with codec `xian-set-1`, including after RPC backfill and snapshot restore. These collection envelopes are not token
balances and are not converted to SQL numbers. Transaction envelopes retain the
original transaction JSON separately from decoded runtime results.

A BDS snapshot contains indexed history. It does not replace the Xian
application-state snapshot, CometBFT data, or validator configuration needed
for node recovery. Set a retention policy for each storage layer and periodically
restore a backup into an isolated environment to confirm it is usable.

## Related Pages

- [GraphQL](/api/graphql)
- [REST API](/api/rest)
- [Starting, Stopping and Monitoring](/node/managing)
