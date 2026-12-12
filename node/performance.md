# Performance and Capacity

Measure a representative workload before changing node settings. Transaction
count alone does not describe execution cost: transfers, deployments, swaps,
delegation rewards, and proof verification stress different parts of the node.

## Establish a Baseline

Record the release revisions or image digests, node topology, CPU and memory
limits, state size, validator/delegator population, and enabled services. Use
the same workload and initial state when comparing configurations.

Observe:

- submitted, included, successful, and failed transaction counts separately
- time spent on proposal and voting, execution, and persistence
- how often heights commit in a later consensus round
- receipt latency and mempool backlog
- CPU use, resident memory, disk latency, and free space
- BDS indexed height and lag when indexing is enabled

The [localnet harness](/node/localnet-e2e) records integration evidence.
For deployment sizing, run a sustained workload across the intended validator
topology with representative state and indexing. Compare offered and
committed rates over the hold and check that backlog stays bounded and
confirmation latency meets the deployment target. After a burst, measure how
long the backlog takes to drain.

## Block Chi Capacity

The genesis fee policy caps each block at `max_block_chi` (500,000 by default),
counted as the sum of the chi each transaction **supplies**, not the chi it
uses. Block capacity therefore depends on how much chi clients supply: five
transactions that each supply 100,000 chi fill a default block even if each
uses a few thousand. Clients should supply a simulated estimate plus a small
margin, which xian-py and xian-js do by default when a transaction omits its
chi limit. See
[Chain Chi Caps](/concepts/chi#chain-chi-caps).

The Rust VM applies transactions in block order, stages their effects in a
block overlay, and reuses parsed contract IR for byte-identical stored text.
See [Block Execution](/concepts/block-execution).

## Find the Expensive Stage

Set `XIAN_PERF_ENABLED=true` on the ABCI process to collect timing data.
Read `/perf_status` through ABCI or the dashboard. The process also writes the
snapshot to `xian-perf.json` in the application home by default.
Use the application metrics endpoint for trends.

| Scope | What it helps investigate |
| --- | --- |
| `check_tx_lock_wait` | time a mempool request waits for the application state lock |
| `check_tx_new`, `check_tx_recheck` | admission time after acquiring the lock, split between new arrivals and rechecks |
| `check_tx_native_admission` | signed transaction validation or cache lookup, and native checks against committed state |
| `check_tx_compact_live` | lookup and live checks for a compact account transaction on the native cache path |
| `check_tx_live_admission` | application-side checks for requests that require the Python state view |
| `block_packing` | time spent selecting transactions for a proposal after acquiring the state lock |
| `finalize_decode` | validation of the block's transaction sequence |
| `tx_process_total` | transaction processing time, including preparation, execution and receipt handling |
| `tx_native_prepare`, `tx_native_execute` | preparation of VM inputs, followed by contract execution and fee settlement |
| `tx_native_receipt_encoding`, `tx_native_to_python`, `tx_receipt_conversion` | successful receipt encoding and conversion of execution results into node data |
| `finalize_result_assembly` | staging nonces and assembling ABCI results and events |
| `finalize_state_root` | application-hash preparation |

The native phase timings and receipt conversion are included in
`tx_process_total`. Compare each stage with the elapsed time
between commits. If that interval grows while execution stays steady, inspect
the pending transaction queue, proposal preparation, and consensus rounds.
Measure queue depth alongside the application's admission and recheck timings.

The native admission cache reuses validation of identical signed transaction
bytes. Each ABCI process keeps up to 32,768 entries within a 128 MiB accounted
cache budget. CheckTx and rechecks enforce the current signing authority,
committed nonce, and chi limits. On paid chains, the sender must also be able to
cover the full fee budget. Native admission checks a `currency.transfer`
amount together with its fee reservation. Execution checks the available
balance again after preceding transactions. Track
the committed receipt to see whether a transfer succeeded.

With profiling enabled, finalized blocks report cache statistics in
`recent_blocks[].metadata.admission_cache` in the performance snapshot.
Subtract successive `hits`, `misses`, and `evictions` from the same process
to measure activity between blocks. `entries` and `retained_bytes` describe
the cache at the end of the block. Use process RSS to measure total resident
memory.

## Include Optional Services

Simulation, dashboard queries, and BDS do not define consensus rules, but they
share host resources and some application request paths. Measure node latency
while these services are busy, not only while they are idle.

For BDS, check whether indexed height keeps up and whether an outage backlog
drains after the database returns. Allow disk capacity for Postgres, snapshots,
and committed blocks and receipts across the expected outage window. See [Pruning and Retention](/node/pruning).

## Contract-Level Improvements

- keep storage values and return payloads compact
- avoid rewriting unchanged state
- reuse values already read within a call
- paginate collection reads
- minimize unnecessary cross-contract calls
- simulate the real call against representative state before choosing a budget

Use the native VM's [chi costs](/reference/chi-costs) for fee reasoning.
Local `ContractingClient` metering uses the native V2 VM and is useful for
regression tests. Use node simulation for a fee estimate against the target
state, transaction envelope and configuration.

## Five-Validator Load Check

From `xian-stack`, run the native load suite to exercise burst and sustained
transaction traffic.

```bash
make localnet-e2e LOCALNET_E2E_SUITE=load
```

Record the exact sibling revisions, offered workload, committed results, and
latency. Repeat with the same input and host limits before comparing changes.
For capacity planning, confirm behavior on the intended validator topology,
state size, and indexing configuration.
