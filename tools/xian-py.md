# xian-py

`xian-py` is the Python SDK for Xian applications, workers, automation, and
operator scripts. The PyPI package is `xian-tech-py`; imports use `xian_py`.

On a [strict network](/concepts/account-security), use `AccountWallet`. A new account is free and
can receive at once. Its first transaction carries the public keys, and the client adds
them by itself. A service that must not hold the recovery keys uses `HybridWallet` with the active
credential. Retain the prepared bytes and RPC hash for
[receipt lookup and recovery](#recovering-uncertain-submissions).

## Install

Use Python 3.14. In a uv project, add the released package and check it.
Expect `xian_vm_v2`.

```bash
uv add xian-tech-py
uv run python -c 'from xian_py import XianClientConfig; print(XianClientConfig().vm_profile)'
```

Use `uv add 'xian-tech-py[hybrid]'` for accounts of strict networks. Other extras include `hd` for mnemonic/HD wallets, `eth` for
Ethereum-style key helpers, `app` for application examples, and `compile` for
offline compiler inspection (it adds the Rust compiler core,
`xian-tech-compiler-core`; use `xian_compiler_core.compile_contract_artifact`).
Contract deployment itself does not need the `compile` extra because validators
compile submitted source.

To work on the SDK itself, use the [sibling workspace](/getting-started/dev-environment#recommended-workspace).
Its uv configuration resolves runtime-types and accounts from the
`xian-contracting` checkout.

## Read and Submit

Use a funded Ed25519 account on a standard [localnet](/node/malachite-localnet).
Set `XIAN_PRIVATE_KEY` to its private seed and `XIAN_RECIPIENT` to the
recipient’s 64-character lowercase public key. Use test funds only.

```python
import os

from xian_py import Wallet, Xian

wallet = Wallet(private_key=os.environ["XIAN_PRIVATE_KEY"])

with Xian("http://127.0.0.1:37000", wallet=wallet) as client:
    balance = client.token().balance_of(wallet.public_key)
    submission = client.token().transfer(
        os.environ["XIAN_RECIPIENT"],
        5,
        mode="checktx",
        wait_for_tx=True,
    )
    print(balance, submission.tx_hash, submission.finalized)
```

Use `XianAsync` in asynchronous applications. The sync and async clients expose
the same core concepts.

For native XIAN, `client.get_balance(address)` and `client.token().balance_of(address)`
read the committed `currency.balances` entry. An address with no entry has a
zero balance. When preparing a send, budget separately for the network fee.
Simulating `currency.balance_of` with that address as the sender can show a
lower value because the simulation reserves the sender's fee before execution.
Other tokens can compute their own balances through `balance_of`.

An account without an entry has zero of any existing token. A contract that does
not exist or keeps no balances raises `TokenNotFoundError`. When the balance cannot
be read, for example from a busy node, the error of the failed read is raised.

Close clients with their context manager or `close()`. `XianAsync` leaves a
caller-supplied HTTP session open; any replacement session the client creates
after that session closes is owned and closed by the client.

Hex-encoded private-key seeds contain exactly 64 hexadecimal characters;
whitespace is not part of the encoding.

## Mnemonic Accounts and Recovery

Install `xian-tech-py[hd]` for mnemonic support:

```python
import os
from xian_py import Wallet
from xian_py.wallet import HDWallet

phrase = os.environ["XIAN_RECOVERY_PHRASE"]
first = Wallet.from_mnemonic(phrase, account_index=0)
second = Wallet.from_mnemonic(phrase, account_index=1)

hd = HDWallet(phrase)
assert hd.get_wallet(account_index=0).public_key == first.public_key
assert hd.get_wallet(account_index=1).public_key == second.public_key
```

`Wallet.from_mnemonic` and `HDWallet.get_wallet` use the same indexed derivation
as the browser and mobile wallets: SHA-256 of the BIP39 seed,
`xian-wallet-seed-v2`, and the four-byte big-endian account index. Both default
to account index `0`; valid indices are integers from `0` through `4294967295`.

These addresses are for networks without strict accounts. For a strict network, take the
other address of the same phrase. It is the same in every Xian wallet and needs the extras
`hd` and `hybrid`:

```python
from xian_py.account import AccountWallet

account = AccountWallet.from_mnemonic(phrase)  # account_index=1 for the next one
print(account.public_key)  # offline and free; the account can receive now
```

The same phrase and account index restore the same Xian address across these
APIs and the wallets. Record the index with your recovery material.
`HDWallet.get_wallet` accepts an account index, not a derivation path.

## Deploy Source

```python
source = """
counter = Variable()

@construct
def seed():
    counter.set(0)

@export
def increment() -> int:
    counter.set(counter.get() + 1)
    return counter.get()
"""

with Xian("http://127.0.0.1:37000", wallet=wallet) as client:
    result = client.deploy_contract(
        "con_counter",
        source,
        mode="checktx",
        wait_for_tx=True,
    )
```

`deploy_contract` and `submit_contract` send source to
`submission.submit_contract`. Validators lint and compile it into canonical
IR for the node’s `xian_vm_v2` profile. Client-supplied deployment artifacts are not accepted.

## Numeric inputs and results

The synchronous and asynchronous clients and offline `create_tx` use `xian_vm_v2` by default. Generic arguments accept Python integers and `Decimal("1.25")` from Python's off-chain `decimal` module. Token helpers also accept decimal strings. The encoder checks precision and magnitude before signing or simulation. Successful contract calls decode exact decimals to `ContractingDecimal`.

## Main Client Surfaces

| Surface | Use |
| --- | --- |
| `Xian`, `XianAsync` | primary sync and async clients |
| `Wallet` | Ed25519 account and signing helper |
| `client.contract(name)` | contract calls, simulation, sends, source, and IR |
| `client.token(name)` | common token reads, transfers, approvals, and events |
| `client.events(...)` | indexed and live event access |
| `client.state_key(...)` | current-state reads for one storage key |
| `EventProjector` | resumable application-owned read models |

Low-level methods remain available for state queries, simulation, transaction
construction, broadcast, receipts, node status, and BDS-backed history.

## Indexed Reads and Events

BDS-backed methods cover blocks, transactions, events, state history, token
portfolios, DEX candles and developer rewards. These
reads are eventually consistent with finalized chain state.

On Malachite, `get_block_by_hash(hash)` requires BDS. When BDS is disabled,
`get_block(height)` reads retained [committed history](/api/#malachite-committed-history).
Both `get_block()` and `watch_blocks()` return the finalized application hash
for that height as uppercase hexadecimal in `block.app_hash`.

Use `get_node_status().signing` for signing mode and vote progress.
`validator_info` can be absent on replicas and inactive validators.
Check `get_bds_status().index_ready` and `height_lag` separately to determine
whether indexed reads are available and how far behind they are.

```python
with Xian("http://127.0.0.1:37000") as client:
    status = client.get_bds_status()
    events = client.list_events("currency", "Transfer", after_id=0)
    history = client.get_state_history("currency.balances:bob")
```

For resumable consumers, use indexed event IDs and BDS cursors. Use
`watch_live_events()` or `.watch_live()` only when low latency matters more
than replayable delivery.

Use an integer `after_id` for `list_events()`. The client checks that each
event ID in a resumed page is greater than the cursor and the preceding ID.
If the page fails validation, keep the previous cursor.

`XianAsync.watch_events()` in auto mode reads from its saved BDS cursor
between WebSocket reconnect attempts. Subscription setup waits for the shorter
of the configured positive read and total timeouts. This deadline does not
limit how long an acknowledged subscription can stay quiet.
Choose a finite, positive polling interval for watches and projectors.
When specifying a batch limit, use a positive integer. The client checks
these settings before issuing any reads.

`XianAsync.watch_blocks()` raises
`RpcError` when the next requested height is below the node's retention
floor. Resume at that height against an archival node to preserve continuity.

`SQLiteProjectionState` stores named integer cursors on a standard SQLite
connection. Its `list_ints(prefix=...)` filter matches a literal,
case-sensitive prefix.

When `get_events_for_tx()` falls back to GraphQL, it reads every page.
The transaction's results share one `max_response_bytes` limit.

When several event sources share one index, `EventProjector` applies events
in ID order across sources. It may defer later events until the next page.
Save the cursor with each applied change and call `await projector.sync_once()`
until it returns zero to catch up.

## Live event filters

Use `filters` to receive only events addressed to your application. Replace
`bob` with the recipient's account identifier.

```python
import asyncio
from xian_py import XianAsync


async def main():
    async with XianAsync("http://127.0.0.1:37000") as client:
        async for event in client.watch_live_events(
            "currency", "Transfer", filters={"to": "bob"}
        ):
            print(event.tx_hash, event.event_index, event.data_indexed, event.data)


asyncio.run(main())
```

The same keyword works on `Xian` with a regular `for` loop, on
`client.events("currency", "Transfer").watch_live(filters={"to": "bob"})`
and on `client.token().transfers().watch_live(filters={"to": "bob"})`.
Omit `filters` for every event of the specified name from that contract.

The node checks up to three indexed parameters on one event. Pass exact text,
integers, booleans or `Decimal` values. Use decimal text or `Decimal("12.5")`
for fractional values. Floats are rejected. Indexed fields appear in
`event.data_indexed`, other fields in `event.data`. The iterator preserves
the event's original position in its transaction. A refused subscription or
missing match positions on a filtered receipt raises `RpcError`.

Live subscriptions reconnect without replay. The BDS-backed `watch_events`
and `watch` APIs use cursors and have separate semantics. See
[indexed event filters](/api/websockets#indexed-event-filters) for the wire
format and matching rules.

## Filtered replay

Use `event_page` with a BDS-enabled node for [filtered event pages](/api/bds#filtered-event-pages).
Both `Xian` and `XianAsync` accept the same indexed values as live filters.
Await the call with `XianAsync`. This example reads forward from the beginning.

```python
from xian_py import Xian

with Xian("http://127.0.0.1:37000") as client:
    cursor = 0
    while True:
        page = client.event_page(
            "currency", "Transfer", filters={"to": "bob"}, after_id=cursor
        )
        for event in page.items:
            print(event.id, event.data_indexed)
        cursor = page.scanned_id
        if not page.full:
            break
```

Persist the cursor after handling each page, including empty pages.
Omit `after_id` to read the newest page first and seed a fresh cursor.
An unsupported node raises an error. The SDK never retries without the filter.

## Submission Modes and Errors

Use `async` to return after broadcast, `checktx` to wait for mempool validation,
or `commit` to wait for block inclusion and receive the execution receipt.
Prefer `checktx` with `wait_for_tx=True` for most application flows.

For pool deposits, payments and withdrawals, pass an explicit
[`chi` budget](/reference/chi-costs#native-private-payments) to `send_tx`.
Omitting it triggers automatic estimation, which sends the arguments to
the RPC node. Keep the record local until broadcast.

For strict private payments the SDK sends `PreparedTransaction.submitted_bytes`
directly via [binary broadcast](/api/#binary-broadcast). Keep the prepared
hash for receipt lookup. Other transactions use JSON-RPC.

`admission` reports the observed CheckTx response as `"accepted"`,
`"rejected"`, or `"unknown"`. An acknowledgement, an RPC refusal before
CheckTx, or a duplicate report can leave admission unknown. A receipt can
confirm inclusion while admission remains unknown.
`submitted=False` indicates a refusal before CheckTx. `finalized` indicates
inclusion in a committed block. Check `receipt.success` for the execution outcome.

Transport retries apply to safe reads. Reconcile ambiguous writes by hash.

The receipt timeout covers RPC lookups, block scans and delays between polls.
Use a positive finite `timeout_seconds` and a finite `poll_interval_seconds`
of zero or more. Invalid wait settings stop submission before signing.

Catch the SDK's structured exceptions when behavior depends on failure type:

- `TransportError` and `RpcError`
- `AbciError` and `SimulationError`
- `TransactionError` and `TxTimeoutError`

## Runtime values in transactions

Transaction arguments accept both typed runtime values and existing tagged JSON,
including mixtures inside nested lists and dictionaries. Large Python integers
use the `__big_int__` wrapper; booleans remain JSON booleans. Do not convert large
integers to floating point.

Pass binary values as Python bytes. If you construct a binary tag yourself,
use hexadecimal text inside it. Use Unicode characters directly in keys and
values. Raw UTF-16 surrogate code points can cause two keys to merge during
JSON conversion, so the encoder rejects them.

```python
from decimal import Decimal

kwargs = {
    "deadline": {"__time__": [2026, 11, 1, 14, 47, 2, 123456]},
    "amount": Decimal("1.25"),
    "raw": b"abc",
    "price": {"__fixed__": "1.23"},
}
```

Simulation and signing use the same bounded V2 encoder. For a typed amount, prefer `Decimal("1.23")`. A prebuilt numeric tag must already contain its canonical text. The encoder rejects Python floats for contract data and recursively checks nested values.

Wire arguments and persistent contract state have different boundaries. The
runtime's storage `encode` API remains strict: ordinary dictionaries cannot
impersonate typed values with reserved codec keys. Use actual runtime values
when writing contract state; accepting raw transaction tags does not weaken
those [storage rules](/smart-contracts/storage#persistent-sets).

## Response size limits

Every RPC, GraphQL and HTTP response is read up to `MAX_RESPONSE_BYTES`
(32 MiB, `max_response_bytes` in the client config) and an x402 payment
challenge up to 64 KiB. A larger or endless body stops the read and raises
`ResponseTooLargeError`, so a hostile node or paid API cannot exhaust memory.

## Recovering uncertain submissions

Automatic sends are coordinated per client, chain, and sender. Local validation
or signing failures release their nonce reservation. Concurrent sends wait for
the preceding submission to finish its admission/finality path.

The SDK compares any hash in a broadcast response with the hash of the exact
bytes it sent. A mismatch raises `RpcError` and leaves the nonce unresolved,
as does a lost broadcast response or a finality timeout.
Structured errors include `details["tx_hash"]` and `details["nonce"]` when the
transaction was prepared. Query that hash before creating another transfer.
The SDK raises `NonceReservationError` if a subsequent automatic send sees the
same network nonce. It resumes once the committed nonce reaches or passes the unresolved nonce.
Check the transaction hash to determine whether the original call executed.
`refresh_nonce()` preserves nonces already allocated by this client.

An explicit `nonce=` bypasses automatic coordination and is the caller's
responsibility. Client instances do not share reservations. Persist signed
transactions and their hashes if recovery must survive application restarts.

A receipt from the transaction index must match the requested hash and include
a positive block height and an execution result. If the index includes the
submitted transaction, the SDK checks its bytes against the requested hash.
When the index cannot supply a complete receipt, recovery can scan recent
blocks. It hashes the exact submitted bytes and checks the corresponding
execution result. Missing or pruned block results leave the outcome unknown.


## Related Pages

- [BDS Indexed Queries](/api/bds)
- [Estimating Chi](/api/dry-runs)
- [Private XIAN payments](/concepts/private-xian)
- [Source repository](https://github.com/xian-technology/xian-py)
