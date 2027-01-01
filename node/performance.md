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
committed rates under sustained load and check that backlog stays bounded and
confirmation latency meets the deployment target. After a burst, measure how
long the backlog takes to drain.

## Strict Network Workloads

Use the [strict localnet](/node/malachite-localnet#start-with-strict-account-authorization)
to include hybrid transaction signatures, ML-DSA-65 votes and authenticated
peer traffic. Comparing `standard` with `strict` changes several costs at
once. To measure a software change, keep both runs on the same profile.

1. Reuse an identical **unstarted test network** and the same signed
   transfers in isolated runs. Use disposable keys. Never clone a live
   validator's signing state. Alternate build order and warm up each run.
2. Measure CPU seconds for the Rust nodes and Xian applications separately.
   Record the offered rate, actual admission rate, committed throughput,
   median and 95th-percentile confirmation times, and number of blocks.
   Include the wait for the final receipt. An extra block can dominate a
   short test, so repeat with a longer workload.
3. Match each submitted hash to a successful receipt and compare balances
   and certified application roots on every node. Repeat on independent
   hosts with realistic bandwidth, mixed calls and signer latency before
   sizing a deployment.

## Transaction Relay and Compact Proposals

Peers announce transactions of at least 256 bytes by ID and send the body on
request. Smaller ones travel inline. Each node checks a transaction before it
passes it on.

A proposer can send a block as a list of transaction IDs when the block has at
least 16 KiB. Validators fill in the bodies from their own queue and request
missing ones, for up to 900 ms. They check the rebuilt block before they vote.
Later rounds, history and sync use the full block.

For a block of 68 [private payments](/concepts/private-xian), the IDs take 2,176
bytes instead of about 6.9 MB. When you measure bandwidth, include the first
distribution of the transactions, signatures and retries.

## Block Chi Capacity

Two limits apply to the same block. For identical transactions, take the
smaller of `floor(max_block_chi / chi_supplied)` and
`floor(block_byte_limit / submitted_bytes)`. Use the active limits and
include the authorization bytes. RPC headers and transport encoding do
not count.

| Example | Supplied chi per call | Capacity at 3,000,000 chi, before byte limits |
| --- | ---: | ---: |
| Transfer | 483 | 6,211 |
| DEX swap | 4,818 | 622 |
| Private payment | 44,000 | 68 |

At 100,871 submitted bytes per [private payment](/concepts/private-xian#transaction-size),
the 8 MiB limit allows 83. The chi cap binds first. A full block of 68
reserves 2,992,000 chi and carries 6,859,228 transaction bytes. A smaller
genesis byte limit can reduce capacity.

The block target is one second. To check whether validators keep up, compare
publication times on **each validator** between consecutive full blocks.
Report partial blocks separately. A short final block can lower the average.
Measure end-to-end throughput from first submission through final receipt,
including the first block wait. A remote sender can limit the offered rate.
Compare with a sender on the RPC host and check whether the queue stays full.

For ordinary calls, a [simulated estimate](/concepts/chi#estimate-before-submission)
plus a small margin avoids reserving unnecessary capacity. Use a
[local budget](/reference/chi-costs#native-private-payments) for private records.

The Rust VM applies transactions in block order, stages their effects in a
block overlay, and reuses parsed contract IR for byte-identical stored text.
See [Block Execution](/concepts/block-execution).

## Private Payment Verification

On Unix, the application verifies two neighbouring private payments at the same
time, one of them in a helper process. If the helper gives no valid answer, the
application verifies the payment itself. Results are applied in block order.

Set `XIAN_MATRICT_VERIFY_PROCESSES=1` before startup to verify one at a time. `2`
or no value uses the helper. The setting is local and changes neither fees nor
consensus.

In a profile, proof verification and the wait for the helper count as
`tx_native_execute`.

When validators share CPU, compare both settings under the same load.
Check the time from the block timestamp to local publication and the
interval between published heights. A faster proof check can leave more
time for consensus without increasing transactions per block.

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

Execution has priority over signature checks for new transactions, except for
blocks that contain only XIAN transfers. Profiling runs both one after the other,
so measure throughput without it and use it only to find a slow stage.

To measure local publication, start the Rust node with
`RUST_LOG=error,xian_malachite=warn,xian_malachite::chain=trace`. Compare the
timestamps of consecutive `publish application decision` records on the same
validator. The `elapsed` field measures only the final database write. The
earlier `stage application decision` record covers the journal and transaction
index. The node can admit transactions against the committed parent during
staging. It pauses admission before the application commit and resumes after
publishing the block and reconciling the queue.

For a burst, record the time to the last admission response and the time
to publication of the last transfer separately. Use the latter to compute
committed transactions per second. Report the first block's delay and the
transaction count at each height alongside the publication intervals.
Partially filled blocks at the end can make a short run look faster.

Each application process caches the checks of up to 32,768 signed transactions
within 128 MiB. Nonce, balance, limits and signing keys are still checked against
the committed state every time.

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
