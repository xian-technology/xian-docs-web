# Hashes & Multihashes

`Hash` stores keyed state.

## Declaration

```python
balances = Hash(default_value=0)
metadata = Hash()
allowances = Hash(default_value=0)
```

## Basic Access

```python
balances["alice"] = 100
balance = balances["alice"]
```

## Multi-Dimensional Keys

Hashes support tuple keys:

```python
allowances["alice", "dex"] = 500
amount = allowances["alice", "dex"]
```

The runtime allows up to 16 key dimensions. If a key or prefix exceeds the
rendering limit, the transaction fails. This applies to reads, writes and
collection helpers.

## Collection Helpers

```python
balances.all()
balances.all("alice")
balances.clear()
balances.clear("alice")
```

Use `balances.all()` to read the whole hash. Slice expressions such as
`balances[:]` are invalid for both reads and writes.

Without arguments, `all()` and `clear()` cover the whole hash. Any argument is a
key prefix: `all("")` and `clear("")` address only entries whose first
dimension is the empty string, not the whole hash.

## Clone Another Hash

Use `clone_from(...)` when you want a one-time snapshot of another `Hash` or
`ForeignHash`:

```python
source_balances = ForeignHash(
    foreign_contract="con_source_token",
    foreign_name="balances",
)

balances = Hash(default_value=0)

@construct
def seed():
    balances.clone_from(source_balances)
```

`clone_from(...)` snapshots the source (including pending writes), clears the
target, then copies the snapshot. Self-cloning preserves the entries. After the clone, the new hash is local state and can be
updated independently.

## Key Rules

- keys are converted to strings
- `.` and `:` are not allowed inside key parts
- slices are not allowed
- a hash key (the parts joined by `:`) longer than 511 bytes is rejected
- a write whose whole storage key, `contract.hash:key` in UTF-8 bytes, is
  longer than 511 bytes fails the transaction with
  `Storage key is too long (N bytes). Max is 511.`, the largest key the node's
  store (LMDB) holds; a read of such a key finds nothing. Non-ASCII text counts
  by its UTF-8 bytes, so `é` uses two
- `key in hash` is intentionally unsupported; read the key and compare against
  your chosen default / sentinel value instead

For direct reads from a local Python client, prefer simple key parts. A
container used as one part can have different text in Python and the VM.
For example, the VM renders a list containing the decimal `2.00` as `[2]`.
Quoted bytes inside a list or set can also differ. Use a contract getter for
these keys so that reads and writes use the same conversion. A tuple at the
top level still selects multiple dimensions.

## When to Use

Use `Hash` for mappings, registries, ledgers, and sparse structured state.

## Scan order and limits

`all()` returns values in lexicographic order of their full stored keys (UTF-8
byte order). Numeric-looking key parts sort as strings: `"10"` precedes `"2"`.
Pending writes override committed values; deleted entries are omitted. Cache
warming and the order in which entries were written do not affect the result.
Static and function-local `ForeignHash` scans use the same ordering.

Native scans charge storage reads as entries are consumed. Scanning stops on
chi exhaustion and enforces a 128 KiB cumulative encoded key/value budget.
An oversized scan fails the transaction instead of returning a partial list.
Keep large collections partitioned by key prefix and avoid scanning an
unbounded collection within a transaction.

Bulk clear/clone operations use the same bounded scans, charge each deletion or
write, and roll back completely on failure. `clear("alice")` deletes descendants
such as `balances["alice", "token"]`; it leaves the exact scalar key
`balances["alice"]` intact. Set that scalar key to `None` to delete it too.
Foreign hashes can be clone sources, but cannot be bulk-write destinations.
Assigning to a `ForeignHash` key, including `+=`, fails with "foreign hashes
are read-only".
