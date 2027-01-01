# Storage Overview

Xian contract state is exposed through four ORM-style primitives:

- `Variable`
- `Hash`
- `ForeignVariable`
- `ForeignHash`

All of them ultimately map to deterministic key-value storage in LMDB.

```mermaid
flowchart LR
  V["owner = Variable()"] --> KV1["con_token.owner"]
  H1["balances['alice']"] --> KV2["con_token.balances:alice"]
  H2["approvals['alice', 'con_dex']"] --> KV3["con_token.approvals:alice:con_dex"]
  FV["ForeignVariable(foundation, owner)"] -.read only.-> KV4["foundation.owner"]
  KV1 --> LMDB["LMDB key-value state"]
  KV2 --> LMDB
  KV3 --> LMDB
  KV4 --> LMDB
```

Every declaration resolves to flat keys of the form
`contract.variable` or `contract.variable:key1:key2:...`, which is also the
shape you use when reading state through `/get/<state-key>`.

## What to Use

| Primitive | Use |
|-----------|-----|
| `Variable` | one stored value |
| `Hash` | keyed or multi-dimensional data |
| `ForeignVariable` | read another contract's variable |
| `ForeignHash` | read another contract's hash |

## Key Facts

- `Variable` uses `.set()` and `.get()`, and also supports top-level dict/list
  helpers for mutable values
- `Hash` uses index syntax like `balances["alice"]`, also in swaps
  (`h[a], h[b] = h[b], h[a]`), chained assignments (`h[a] = h[b] = v`) and as
  a loop target. A helper in the same contract can write to a hash passed to it
- hash keys can be multi-dimensional
- a key is stored as its text, so `h[1]` and `h["1"]` are the same entry, and
  so are `h[()]` and `h[""]`
- foreign storage is read-only by design
- values are encoded deterministically for consensus safety

Use the pages in this section for the exact behavior of each primitive.

The node validates writes and events against its consensus encoding before
applying them. Unsupported nested values fail the whole transaction rather
than being stored as text. See the
[State Model](/concepts/state-model#stored-and-event-values) for supported value
boundaries and rollback behavior.

## Persistent sets

Deterministic `set()` and `frozenset()` values can be stored under the current
[execution revision](/node/upgrading#execution-policy).
Their `xian-set-1` encoding preserves member types, including tuples, nested
frozen sets, bounded integers and exact fixed-point decimals.
View-produced builtin sets must first be converted to a deterministic wrapper;
callables and interface descriptors cannot be stored through either kind.
Numeric members must be finite, including when chi metering is disabled.

Python's `ContractingSet` and `ContractingFrozenSet` use V2 equality by
default. Pass a list such as `[True, 1]` to retain both members. A Python
built-in set such as `{True, 1}` merges them before the wrapper sees them.

The SDK decodes set query responses into their deterministic wrapper types.
Raw queries return tagged JSON with `info="dict"`, for example:

```json
{"__set__":{"codec":"xian-set-1","items":[["int","3"],["str","alice"]]}}
```

When a typed argument promotes integers to decimals, the VM restores the
canonical order of set and frozen set members before storing them.

Each set envelope is bounded to depth 64, 131,072 typed member nodes, and
8 MiB of ASCII-escaped JSON. Across a whole stored payload, the sum of the
squares of all set cardinalities must not exceed 8,388,608. This bounds the
work required to normalize sets; a single flat set can contain at most 2,896
members. Nested sets also consume this work budget. Normal metered storage
write limits remain stricter. Native byte charges use canonical compact UTF-8
JSON; the encoding size cap conservatively accounts for ASCII escaping.

The runtime serializer also checks the ordinary value tree before encoding,
including payloads without sets: depth is limited to 128 from a root at depth
zero, with at most 1,048,576 visited values. Dictionary keys and values count
separately; repeated references count each time. Set members have the separate
envelope limits above. Cycles and non-finite numbers are rejected. SDK
transaction kwargs using this serializer receive these checks before signing.

Every V2 string and dictionary key must be valid Unicode, including in
nested collections. Python strings containing surrogate code points fail
encoding. Use the actual Unicode character for supplementary text.

The storage encoder checks the expanded wire representation, including
type tags. Leave room for these wrappers when storing deeply nested values.

Serializer limits do not replace node or VM limits. The node checks depth 128
on the complete transaction JSON, including its outer envelope. The VM checks
external values independently at depth 128 and 131,072 visited values;
transaction size, execution and storage limits also apply.

Ordinary stored dictionaries cannot contain reserved runtime tag keys such as
`__set__`, `__frozenset__`, `__fixed__` or `__big_int__`. Supply the actual typed
value instead of constructing a codec tag by hand.

## Declarations and storage authority

Declare writable `Variable` and `Hash` storage, and `LogEvent` schemas, directly
at module scope. The compiler binds each declaration to the contract and its
variable name:

```python
balance = Variable(default_value=0)

@export
def update(value: int):
    balance.set(value)
```

Constructing writable storage inside a function is not supported. Constructor
aliases and class information obtained from `importlib.Var(...).type` cannot
be used to construct storage or choose another contract's writable keys.
Use the declared object to update your own state, and call the other
contract's exported functions to request changes to its state.

The direct `ForeignVariable(...)` and `ForeignHash(...)` forms below are the
read-only exception for function-local references. Use those constructor
names directly; aliases and descriptor type values do not create references.

## Methods through storage types

Public storage methods can be retrieved from a storage type and called with an
existing storage object as the explicit receiver. The descriptor's `type`
field provides the class without constructing another storage object:

```python
balance = Variable(default_value=0)

@export
def increment():
    variable_type = importlib.Var("balance", Variable).type
    read = variable_type.get
    variable_type.set(self=balance, value=read(balance) + 1)
    return balance.get()
```

Unbound methods use the same signatures and storage paths as the corresponding
bound methods. The receiver must belong to the actual storage family:
`Variable` methods accept variable receivers, `Hash` methods accept hash
receivers, and event emission requires a declared `LogEvent`. Passing a hash to
`Variable.get`, for example, fails instead of selecting a different operation
by method name.

The class's public method surface and the receiver's authority are both checked.
A local class's write method cannot write through a foreign receiver. A foreign
class exposes only its permitted read methods, even if a local receiver is
passed to it. Retrieved methods remain execution-local and do not grant another
contract's writable storage authority. See
[Foreign Variables & Hashes](/smart-contracts/storage/foreign).

## Dynamic foreign reads

Create a foreign reference inside a function when its target is known only at
call time. The native VM supports hash indexing, hash `.all(*prefix)` scans,
and variable `.get()` reads:

```python
@export
def standard_of(contract: str):
    metadata = ForeignHash(foreign_contract=contract, foreign_name="metadata")
    return metadata["standard"]
```

Use `foreign_contract` and `foreign_name` keyword arguments. Each target must be
one ASCII identifier (letters, digits, underscores; no leading digit), not a
composed state key. Missing values return `None`. References are local values;
they cannot be stored on-chain or passed through external contract calls.
Aliases retain their target, and each read observes current transaction state.

Foreign references remain read-only: assignment, clearing, cloning into them,
and mutating helpers are rejected. A fetched list or dictionary is a copy;
changing a local copy does not change the foreign state. Reads and scans incur
the VM's normal storage operation and byte charges and obey the transaction's
chi budget.
