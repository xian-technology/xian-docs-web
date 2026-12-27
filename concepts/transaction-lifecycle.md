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

The account policy determines which signatures authorize the call. A strict network
requires Ed25519 and ML-DSA-65 signatures from the active key epoch. The
[first transaction](/concepts/account-security#the-first-transaction) of an account also
carries its public keys, at no extra cost. The SDKs add them.

Sign the canonical payload with the SDK. The **RPC transaction hash** is
SHA-256 of the submitted transaction, including its authorization. For
standard Ed25519 calls the node receives lowercase hexadecimal text as
ASCII bytes. For strict account spends it receives a binary frame, with the public keys in it
if it is a first transaction.
[Private payments](/concepts/private-xian#transaction-size) place the record
in that frame. RPC headers and transport Base64 are outside the hash.

Use a distinct chain ID for each network to prevent cross-network replay.
The nonce protects each sender against replay on the same chain. Use the
next nonce; see [Nonces and Ordering](#nonces-and-ordering). A sender's first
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

Each node holds a bounded number of pending transactions. Once its pool is half
full, by count or by size, a sender can hold at most 64 pending transactions or
512 KiB there. This keeps room for other senders. A node with a full pool, or a
sender beyond its share, answers `transaction pool is full`; submit the same
signed transaction again after some of the pending ones commit.

Admission leaves the sender's committed nonce unchanged. A node refuses a
second transaction for a sender and nonce that is already pending in its
mempool. `/get_next_nonce/<address>` returns the latest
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

Proposers order each sender's transactions by nonce and hold a later
nonce back while a lower one may still arrive; see
[Nonces and Ordering](#nonces-and-ordering). A committed call that fails
also consumes its nonce. See [The Application Boundary](/concepts/abci#transaction-path-across-the-boundary)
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

## Nonces and Ordering

### Send in Nonce Order Through One Node

Let the SDK assign nonces, and send each sender's transactions in nonce
order through one node. That node then sees the whole sequence. It refuses
a second transaction for a nonce that is already pending there, and every
transaction of the sequence is available when it proposes. Other proposers
receive the transactions by relay, which can reorder them. A proposer then
waits for the missing lower nonce, usually until the next block.

Spreading one sender's transactions over several nodes also works, but it
waits more often. Different nodes can also each accept a different
transaction for the same nonce, and only one of them can commit. Switching
to another node when the first one is unavailable is fine.

`/get_next_nonce/<address>` counts committed transactions only. To send
several transactions without waiting for each commit, keep track of the
next nonce in the client, as the SDKs do.

### How Proposers Order a Sender's Transactions

When building a block, a proposer:

- places each sender's transactions in ascending nonce order within that
  sender's positions in its candidate list, for every kind of call;
- holds a transaction while a lower nonce from the same sender is pending
  in its mempool;
- holds a transaction for about three seconds after it arrives while a
  missing lower nonce may still be relayed, then lets it skip that nonce.

A committed transaction makes every lower pending nonce of its sender
invalid. These are proposer rules: block validation accepts any nonce that
advances by 1 to 1,024. A proposer that stays cut off from the lower nonce
for longer than three seconds, or one that does not follow these rules,
can still commit a later nonce first. When every transaction must execute,
or one call depends on the outcome of another, wait for the successful
receipt before sending the next transaction.

### Retry an Uncertain Submission

When a broadcast times out or its outcome is unknown, look up its hash. To
retry, resend the same signed bytes. Identical bytes have the same hash and
execute at most once. Signing the same call again with a new nonce creates
a second transaction, and both can execute if the first one is still
pending somewhere.

Accepted transactions wait in memory. If every node that holds one stops, it
is gone. A waiting transaction is also dropped when its sender can no longer
cover its fee. Resend the same bytes in both cases.

A CheckTx rejection does not use the nonce. Fix the cause and sign the
corrected transaction with the same nonce.

### Skip a Nonce

Skip a nonce only when no node holds a transaction for it, for example a
reserved nonce whose transaction was never broadcast. Sign the next
transaction with a higher nonce. Proposers hold it for about three seconds
in case the missing nonce arrives, then include it. The skipped nonce can
never be used afterwards.

A skip does not cancel a pending transaction, because proposers include the
pending lower nonce first. A pending transaction cannot be replaced either:
a node refuses a second one for the same sender and nonce with
`a transaction with this sender and nonce is already pending`. A pending
transaction leaves a node's mempool when it commits, when a recheck finds
it invalid, or five minutes after that node received it. Until every node
has dropped it, it can still commit.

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
