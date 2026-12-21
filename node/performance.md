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

The relay announces transactions of at least 256 bytes by their 32-byte
transaction ID. A peer requests missing bodies over the same connection.
Smaller transactions travel inline. Reconnecting peers receive offers for
the pending queue. Live forwarding skips the authenticated sender.
Nodes run admission checks on received transactions and filter
delayed copies from the last two committed blocks.

A [private payment](/concepts/private-xian) travels between peers in its
canonical binary transaction frame. The receiving peer checks the ID
against these bytes. The node uses the same bytes for block limits and
fee metering. Wallets can use [binary broadcast](/api/#binary-broadcast).

In round zero the proposer can send block fields and an ordered list of
transaction IDs for blocks of at least 16 KiB when the list saves space.
Validators use a bounded local cache and request
missing transactions. They reconstruct the canonical block, check its
signed ID and run normal proposal validation before voting. A cache miss
can delay a vote. A validator can wait up to 900 ms for missing data.
Re-streams, later rounds, history and certified sync use the full block.

For a block of 68 private payments, the IDs alone take 2,176 bytes.
Include proposal metadata, signatures, initial transaction distribution,
missing bodies and retries when measuring bandwidth. Compare publication
intervals on every validator with warm and cold caches.

The validator checks its ML-DSA-65 signing output. Repeated precommit
verification can reuse a successful result only for the same signed bytes,
key and signature. Validator membership, signer uniqueness and quorum
remain mandatory. Measure first and repeated checks separately. A reduction
in node CPU time does not change the [chi schedule](/reference/chi-costs).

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

On Unix, the application verifies adjacent native private payments in
parallel by default. It runs one verification locally while an isolated
helper verifies the next payment using the same native VM. The helper
starts only when needed and returns a fixed-size binary result over a
local socket. The application checks that the payment and its ledger
notes still match. If the reply is missing, malformed or no longer
applicable, the application verifies the payment locally. It applies
spends, fees and state changes in block order.

Set `XIAN_MATRICT_VERIFY_PROCESSES=1` in the ABCI process environment
before startup to verify serially. Unset the variable or set it to `2`
to use the helper. Other values select serial verification. Platforms
without Unix helper support always verify locally. This setting is local
to each node and leaves fees, block limits and consensus rules unchanged.

When profiling private payments, use `tx_native_prepare` to measure
argument preparation and transaction hashing. The VM passes a single
string `record` argument directly from the decoded payload. Proof
verification and time waiting for the helper fall under `tx_native_execute`.
The helper's reply stays on the validator and contributes no peer traffic.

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

Malachite can check new compact spends against the last committed state
while the VM executes a block of XIAN transfers. For mixed blocks and other
contract calls, the application gives execution priority to avoid CPU
contention with signature checks. One dedicated CheckTx connection handles
these submissions and peer relays in order. Requests that need the live
driver wait for execution. Admission pauses during commit, publication and
queue rechecks. Enabling the application profiler also serializes admission
with execution. Use unprofiled runs to measure throughput and separate
profiled runs to investigate individual stages.

The native admission cache reuses validation of identical signed transaction
bytes. Each ABCI process keeps up to 32,768 entries within a 128 MiB accounted
cache budget. CheckTx and rechecks enforce the current signing authority,
committed nonce, and chi limits. On paid chains, the sender must also be able to
cover the full fee budget. Execution checks the transfer amount against
the balance left after preceding transactions and fee reservation.
Track the committed receipt to see whether a transfer succeeded.

Different relay paths can deliver transactions out of order. When preparing
a proposal, the node orders adjacent compact spends from one sender by
nonce. It keeps the first eligible spend for a duplicate nonce and never
moves spends across another sender or a key change. See
[Nonces and Ordering](/concepts/transaction-lifecycle#nonces-and-ordering)
for how proposers order and hold each sender's transactions. Check receipts
before assuming a submitted batch has settled.

After a compact spend passes signature verification, the native path checks
the committed account record, policy, nonce and fee inputs in one snapshot.
Proposals can reuse the decoded document for identical bytes. Each proposal
still checks the sender’s current authority and any earlier account change
in the same block.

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
