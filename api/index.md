# APIs & Interfaces

Use the node RPC for transactions and committed state. A standard
[localnet](/node/malachite-localnet) starts its first validator on port
`37000`. A prepared [deployment](/node/configuration#public-exposure)
defaults to `26657`. Use the address reported by your node.

## Examples

```bash
export XIAN_NODE_URL=http://127.0.0.1:37000
curl --fail "$XIAN_NODE_URL/status"
for key in chi_cost.S:value __fee_policy __chi_minimums; do
  curl --fail --get "$XIAN_NODE_URL/abci_query" \
    --data-urlencode "path=\"/get/$key\""
  echo
done
curl --fail "$XIAN_NODE_URL/committed_blocks?after_height=0&limit=1"
```

Check `result.node_info.network` against your chain ID. For `abci_query`,
inspect `result.response.code` even after HTTP success. Zero means the query
succeeded. Otherwise inspect `log`. The value is base64-encoded. In the
first query, a default localnet returns `info` of `int` and `value` of
`NTAw`, which decodes to `500` chi per XIAN. The two policy queries
return Base64-encoded JSON objects. Check `info` before decoding a
value because a key can be absent.

## Which Surface To Use

| Task | Interface |
| --- | --- |
| Check a node | `/health` for reachability, `/ready` for a recent matching checkpoint, `/status` for network and height |
| Read blocks or receipts | Node RPC `block`, `block_results`, `commit` and `tx` |
| Submit signed bytes | [Broadcast](/concepts/transaction-lifecycle) with `broadcast_tx_async`, `broadcast_tx_sync` or `broadcast_tx_commit` |
| Read current state | `abci_query` with the paths below |
| Estimate execution cost | [Simulate a call](/api/dry-runs) |
| Follow live updates | [Node or dashboard WebSocket](/api/websockets) |
| Build an explorer | Optional [dashboard REST API](/api/rest) on port `8080` |
| Search indexed history | [BDS](/api/bds) or [GraphQL](/api/graphql). Check the indexed height before relying on a recent result. |

## Node Observations

`GET /status` returns `result.signing` alongside the node and sync information.
The object has `mode` (`local`, `remote` or `replica`), booleans `expected` and
`session_up`, and integer fields `expected_since_height`, `last_prevote_height`,
`last_precommit_height` and `failures_total`. Vote heights start at zero each
process start. These are [local diagnostics](/node/managing#signing-alerts).
`result.protocol_info` reports `protocol`, `supported_protocols`,
`next_upgrade_height` (a string), `next_upgrade_protocol`,
`next_upgrade_supported` and `upgrade_required`. The `next_upgrade_` fields
are null when no upgrade is scheduled. See [protocol upgrade alerts](/node/managing#protocol-upgrade-alerts).
Use `net_info` to check the node's current connections.

The application query path `/retention_policy` returns the committed
`height`, `last_block_nanos`, `app_hash`, `block_hash`, `evidence` limits,
`schema_version` and local `indexed_height`. The latter can differ across
nodes at the same height. A null value means indexing is disabled. A zero
watermark blocks pruning. Never assume a missing response permits
[history removal](/node/pruning).

## Binary broadcast

Send the submitted bytes as the entire HTTP POST body. Set
`Content-Type: application/octet-stream` and omit query parameters.
An empty body or a query string is invalid. The response is a JSON-RPC
result or error with a null ID.

| Path | SDK mode | What a successful response confirms |
| --- | --- | --- |
| `/broadcast_tx_async` | `async` | The node received the submission. Admission is pending. |
| `/broadcast_tx_sync` | `checktx` | CheckTx completed. Check `result.code` for acceptance. |
| `/broadcast_tx_commit` | `commit` | Check `result.check_tx.code`. After acceptance, check `result.tx_result.code` and `result.height`. |

This example reads the prepared bytes from `signed.tx`.

```bash
curl -H 'Content-Type: application/octet-stream' --data-binary @signed.tx \
  "$XIAN_NODE_URL/broadcast_tx_sync"
```

The SDKs use this transport for [strict private payments](/concepts/private-xian#transaction-size).
For JSON-RPC, send the same bytes as padded Base64 in `params.tx` to
`POST /`. Both transports produce the same [RPC transaction hash](/concepts/transaction-lifecycle#payload-and-signature).
After a timeout, look up that hash before signing a replacement.

## Current-state queries

Pass the path as a quoted string to `abci_query` as in the example above.
For HTTP GET, serialize the path once as a JSON string before URL encoding
it. Everything after `/get/` belongs to the storage key, including any slashes.
Contract information and listings report `submitted_at` in UTC to the second.
Use the [latest committed height](/concepts/state-model#queries).

| Path | Result |
| --- | --- |
| `/get/<state-key>` | One stored value |
| `/get/chi_cost.S:value` | Chi per XIAN |
| `/get/__fee_policy` | Fee mode, maximum chi per transaction and maximum supplied chi per block |
| `/get/__chi_minimums` | [Minimum chi and bytes per chi](/concepts/chi#transaction-minimums) |
| `/get/__execution_policy`, `/execution_schedule` | [Execution schedule](/node/upgrading#execution-policy): each protocol, its start height and components |
| `/protocol_status` | Protocol of the next height, the next upgrade, whether this build supports them, and the build's protocols |
| `/get/_accounts.policy` | [Account authorization policy](/concepts/post-quantum-security#check-your-network), when configured |
| `/get/_accounts.records:<address>` | Active and recovery public keys and current epoch, once the account has sent a transaction |
| `/keys/<prefix>/limit=25` | Matching keys with a [continuation cursor](/api/rest#abci-query-pass-through) |
| `/get_next_nonce/<address>` | Next nonce based on committed transactions |
| `/contract_info/<name>` | Deployment and ownership metadata |
| `/contract_source/<name>`, `/contract_ir/<name>` | Normalized source and compiled IR |
| `/contract_methods/<name>`, `/contract_vars/<name>` | Export signatures and storage declarations |
| `/contracts_page/limit=25` | [Paginated contract catalog](/api/rest#bounded-archive-pages) |
| `/validators_policy`, `/validators_active`, `/validators_candidates` | Validator policy, active set and candidates |
| `/validators_validator/<account>` | Individual validator record |
| `/validators_pending_unbonds_page/<owner>/limit=10` | [Pending unbonds for one owner](/api/rest#bounded-archive-pages) |
| `/validators_open_votes_page/limit=10` | Page of active governance votes |
| `/validators_vote/<id>`, `/validators_vote_records/<id>` | Proposal and votes for a numeric ID |
| `/state_patch_bundles`, `/scheduled_state_patches/<height>` | Local patch inventory and [scheduled changes](/node/protocol-governance) |
| `/perf_status` | [Application profiling](/node/performance) |

The current-state ABCI path `/evidence_policy` reports schema version 1, the
committed `height`, `app_hash`, exact `last_block_nanos`, and the full effective
evidence limits triple (`max_age_num_blocks`, `max_age_duration` in nanoseconds and
`max_bytes`) evaluated at that timestamp. Integer fields are decimal strings,
except `schema_version`.
It accepts no path arguments. This reports committed application metadata;
the query response alone is not an independent proof of a checkpoint. See
[Slashing and Evidence](/node/staking#slashing-and-evidence).

## Malachite committed history

Poll `GET /committed_blocks?after_height=0&limit=1` on an archival node to read
blocks and their execution receipts from height 1. Save `next_after_height`
after processing each page and resume from that value after a disconnect.
At the tip, set `wait_ms` to long-poll for the next block. Requests allow up to
four blocks per page and a wait of up to 10 seconds. An omitted cursor starts
at the tip. An empty page leaves the cursor unchanged. Each entry contains
`block_id`, `block`, and `block_results` for the same durably published block.
Receipts follow transaction order within that block.

For the state after executing height `H`, decode `block_results.app_hash`
from base64. Its 32 bytes match the hexadecimal `app_hash` in the BDS row
for `H`. The hexadecimal `block.header.app_hash` describes the state entering
that block. The two hashes can differ even at height 1.

### System receipt

Validators also change state without a transaction: they apply penalties,
rebalance the validator set at an epoch, record block times and carry out
approved patches and protocol changes. A block with such changes has one
`SystemReceipt` entry in `block_results.finalize_block_events`. Its `data`
attribute is a JSON text with two lists:

- `events`: the contract events these calls emitted, in order
- `state`: each changed `key` with its final `value` in this block, or `null`
  for a deletion

Values have the format of transaction receipts. Apply `state` after the
receipts of the block's transactions. A block without such changes has no entry.

The native `/block`, `/committed_blocks` and WebSocket `NewBlock` responses
list included duplicate-vote proofs in `block.evidence.evidence`. Each
`xian/MalachiteDuplicateVoteEvidence` entry contains `value.vote_a` and
`value.vote_b`. Each vote gives the infraction `height` as a decimal string,
the `validator_address` as uppercase hexadecimal and the canonical signed
Malachite vote in base64 as `malachite.signed_vote`. The two votes appear in
canonical byte order. Inclusion alone does not establish that the application
applied a [penalty](/node/staking#slashing-and-evidence).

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
Use a Malachite verifier for the native certificate. The projected JSON header alone does not prove finality.

## Native XIAN private pool queries

Use the node's JSON-RPC `abci_query` on a trusted, synchronized node. `/matrict/status` returns the enabled flag, suite, chain and pool IDs, committed height and app hash, and note and spent-serial counts. `/matrict/notes/start=0/limit=16` returns an append-only slice of public notes and encrypted delivery records. `/matrict/serials/start=0/limit=128` returns spent serials. For a consistent scan, capture the starting counts and stop at those counts. Wallets confirm the pinned chain and pool identity before processing data. [Private XIAN payments](/concepts/private-xian)

Append `/proof=1` to any of these paths for an enabled pool, for example
`/matrict/notes/start=0/limit=32/proof=1`. This is a path option for committed
state. Leave the generic ABCI `prove` flag unset. The `proofs` array uses
one canonical padded Base64 string per key. Each string concatenates the
32-byte sibling hashes from root to leaf, up to 256 siblings.

| Response | Keys in proof order |
| --- | --- |
| Status | `__runtime_features.matrict`, `__matrict_pool_id`, then pool `note_count` and `serial_count` |
| Notes | Pool `notes:i` followed by `deliveries:i` for each public index in order |
| Serials | Pool `serial_index:i` for each public index in order |

Prefix pool fields with `con_native_shielded_pool.`. Reconstruct the stored
JSON with no spaces. The delivery value has `output_index` first and
`packet` second. Use the V4 state tree's leaf and path definitions and
fold the siblings in reverse order. Verify the starting counts and every
requested index up to those counts. Check each distinct root against the
selected node's committed headers. A changed root at H requires the header
at H+1 naming H as its parent. A quiet tip may already carry the same root.
Membership proofs depend on authentic headers. The validating RPC remains
trusted for finality and freshness.

## Main Surfaces

```mermaid
flowchart TD
  App["Wallets, SDKs, dapps, services"]
  RPC["Node RPC"]
  ABCI["ABCI query paths"]
  Node["Xian application"]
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
  RPC -->|Committed blocks and receipts| BDS
  BDS --> GraphQL
  ABCI -->|indexed reads when BDS enabled| BDS
  Node --> Metrics
```

## Exposure Model In The Maintained Stack

The [native Malachite deployment](/node/#fresh-malachite-network) binds
validator RPC and the optional dashboard to loopback. Use a replica for
client traffic and archival history. The native metrics listener, when
enabled, binds to the node's private peer interface.

Choose exposure separately for node RPC, query and dashboard services, and
metrics. Limit network access and apply request budgets on the selected
replica. [Native bind addresses](/node/configuration#public-exposure)

Bracket IPv6 literals in URLs, for example `http://[::1]:37000/status`.
