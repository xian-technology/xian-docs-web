# Transaction Lifecycle

A Xian transaction moves through signing, mempool admission, consensus,
deterministic execution, atomic commit, and optional indexing.

```mermaid
flowchart TD
  Build["Build payload with chain ID, nonce, call, and chi limit"]
  Sign["Sign with the account’s current authority"]
  Broadcast["Broadcast through node RPC"]
  Check["CheckTx admission"]
  Mempool["Mempool"]
  Consensus["Proposal checks and Malachite block decision"]
  Execute["Application executes and calculates the state root"]
  Commit["Node publishes the committed checkpoint"]
  Read["Committed state and transaction results"]
  BDS["Asynchronous BDS history"]

  Build --> Sign --> Broadcast --> Check
  Check -->|accepted| Mempool --> Consensus --> Execute --> Commit --> Read
  Read -.-> BDS
```

## Payload and Signature

The signed payload includes:

- sender, chain ID, and nonce
- target contract and exported function
- keyword arguments
- submitted chi limit

The account policy determines which signatures authorize the call. Registered
accounts require Ed25519 and ML-DSA-65 signatures from the active key epoch.
See [Account security](/concepts/account-security).

Sign the canonical payload with the SDK. The **RPC transaction hash** is
SHA-256 of the submitted transaction, including its authorization. For
standard Ed25519 calls the node receives lowercase hexadecimal text as
ASCII bytes. For strict account spends it receives a binary frame.
[Private payments](/concepts/private-xian#transaction-size) place the record
in that frame. RPC headers and transport Base64 are outside the hash.

Use a distinct chain ID for each network to prevent cross-network replay.
The nonce protects each sender against replay on the same chain. Use the
next nonce. A proposer never lets a later nonce overtake a lower one that is
pending in its mempool. It also holds a later nonce for about three seconds
while a missing lower one may still be relayed, then lets it skip the gap. A
committed later nonce makes every lower pending nonce invalid. A sender's first
nonce can be 0 through 1,023. After that, the mempool accepts nonces 1 to
1,024 above the sender's latest committed nonce. For example, after nonce
10 commits, the range is 11 through 1,034. Pending transactions leave this
range unchanged. The wire maximum remains 9,007,199,254,740,991.

SDKs support `async`, `checktx`, and `commit` broadcast modes. An `async`
acknowledgment confirms submission without waiting for admission. The
`checktx` response reports admission. A committed receipt reports execution
success or failure. Use a receipt wait when the application needs the execution
result.

## CheckTx

Before mempool admission, the application checks payload shape, signature,
chain ID, nonce and fee policy. Both modes enforce the [transaction
minimums](/concepts/chi#transaction-minimums) and `max_tx_chi`.
Paid mode also requires enough native-token balance to
cover the submitted chi limit at the chi rate. CheckTx checks the fee reservation
alone. During execution, a native `currency.transfer` can spend only the
balance left after that reservation.

Admission leaves the sender's committed nonce unchanged. Two pending
transactions from the same sender can use the same nonce. If one commits,
the other becomes invalid. `/get_next_nonce/<address>` returns the latest
committed nonce plus one, or zero when no transaction has committed for that
sender.

After a block commits, the native node rechecks queued transactions against
committed state. The node can reuse static validation for
identical signed bytes and checks the applicable fee, balance, and nonce rules
against the current state.

## Consensus and Execution

Proposers select transactions within the block's byte budget and the
`max_block_chi` sum of supplied chi. Validators check the same nonce limit
in block order. The first transaction for each sender is checked against
committed state. Each later transaction from that sender must advance by
1 to 1,024 from the preceding one in the block.

Peers can receive the same payments in different orders. When building
a proposal, the native node tries a sender's available `currency.transfer`
calls in ascending nonce order within that sender's candidate slots.
For example, if 13 arrives before 12 and both are available, the proposer
tries 12 first. It keeps other senders' slots in place. A different call
from the same sender, an unknown format or a binary private payment
separates groups of transfers.

This preference cannot guarantee inclusion. If 12 is missing from the
candidate list, fails a check or does not fit, 13 can still commit.
Wait for a successful receipt before sending the next payment when
every payment must execute.

Committing a transaction with nonce 13 makes every lower nonce unusable
for that sender, even if some transactions are still pending. A committed
call that fails also consumes its nonce. If one call depends on the outcome
of another, wait for the first call's successful receipt before submitting
the second. See [The Application Boundary](/concepts/abci#transaction-path-across-the-boundary)
and [Chain Chi Caps](/concepts/chi#chain-chi-caps).

Malachite decides the transaction order and block timestamp. The Xian
application executes the calls in that order through `xian_vm_v2`, with
the same block timestamp for every transaction.

For each transaction, the runtime:

1. injects `ctx` and block metadata
2. dispatches the exported function
3. meters VM operations, storage, and host calls
4. buffers writes, events, return value, and fee/reward effects
5. discards application writes and events on failure

Transactions in a block run one after another in block order. See
[Block Execution](/concepts/block-execution).

## Commit

Successful transaction effects and required fee accounting are assembled into
one block transition. Xian commits state, nonce data, height, block time, and
the state-root marker atomically in LMDB. The Rust node publishes the decided
block and receipts once LMDB records the matching height, block ID, and root.
The next block header carries that application root.

The LMDB marker is authoritative on restart; auxiliary JSON metadata is only a
repairable convenience copy.

## Results

The native VM encodes the receipt for each executed transaction.
The RPC carries the encoded receipt in `tx_result.data`. The decoded payload
includes the following fields.

| Field | Meaning |
| --- | --- |
| `hash` | Xian execution-result hash; distinct from the node RPC transaction hash |
| `status` | `0` success, `1` failure |
| `chi_used` | metered chi charged/reported (in paid mode including the [unused-chi charge](/concepts/chi#unused-chi-charge)) |
| `result` | encoded function result or error |
| `state` | committed writes, including fee effects where applicable |
| `events` | committed contract events |
| `rewards`, `reward_records` | fee payouts by recipient, also for a failed paid transaction; delegators' rewards appear as one `delegator_pool_reward` per active validator (paid out later by `validators.claim_rewards`) |

SDK receipts wrap this together with the original transaction, RPC metadata,
and success/error helpers.

Use the RPC transaction hash returned by broadcast for RPC receipt lookup
and BDS queries. The embedded execution-result hash uses a separate Xian hash
calculation and is not interchangeable with that lookup identifier.

When the transaction index is unavailable, the Python and JavaScript SDKs
can recover a receipt from recent blocks. Both wait for the matching block's
execution results and report their actual status. If those results lag behind
the block, receipt polling retries the same block until the results arrive or
the configured timeout expires.

In the Python SDK, `get_tx` raises `TxNotFoundError` when the queried node
cannot find the transaction in committed blocks. For a submission that may
still be pending, use `wait_for_tx` with the original hash.

## Failure Boundaries

| Failure | State/effects |
| --- | --- |
| CheckTx rejection | no mempool entry, no state, no fee |
| assertion or runtime error | application writes and events roll back and the committed call consumes its nonce. Paid mode charges execution plus half of unused chi. Only the execution portion funds rewards, with no developer share. |
| out of chi | application writes and events roll back and the committed call consumes its nonce. Failed execution reports a bounded cost up to the supplied limit. |

## Indexing

The node RPC exposes committed blocks and transaction receipts. Dashboard WebSockets
provide live non-durable notifications. BDS indexes blocks asynchronously, so
history/event rows can appear shortly after finality.

## Related Pages

- [Block Execution](/concepts/block-execution)
- [Chi and Metering](/concepts/chi)
- [BDS Indexed Queries](/api/bds)
