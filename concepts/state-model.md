# State Model

Xian stores durable contract data in a key-value database. Contract state must
use `Variable` or `Hash`; ordinary module globals are recreated for each
execution and are not persistent.

## Keys

Storage keys use this shape:

```text
contract.variable:key1:key2
```

Examples:

| Contract access | Storage key |
| --- | --- |
| `currency.balances["alice"]` | `currency.balances:alice` |
| `currency.approvals["alice", "con_dex"]` | `currency.approvals:alice:con_dex` |
| `con_app.owner` | `con_app.owner` |

The ORM constructs these keys. Applications use the same shape for direct
state queries. Contract names and hash key parts cannot contain the reserved
`.` or `:` separators.

## Stored and Event Values

Stored values and event fields must be representable by the node's consensus
encoder. This includes ordinary scalar values, supported decimal and datetime
values, bytes, and nested lists, tuples, and dictionaries with string keys.
Deterministic `set()` and `frozenset()` values use the tagged set codec.
Event fields must also satisfy their declared schema. The complete storage key
must be valid UTF-8 and occupy 1 to 511 bytes. An individual hash key part
can be empty.

A temporary dictionary can use an integer key for a contract-local lookup.
Dictionaries in external arguments, returned values, and state require string
keys at every nesting depth. For example, a contract can look up
`by_id[7]` and return the value, or build a separate mapping with string IDs
for its public interface.

Returning `{"items": [{7: "alice"}]}` fails at the native VM boundary. The
transaction discards all tentative writes and events. An unencodable write
or event likewise fails the transaction. Consumed chi and the normal failure
fee policy still apply.

See [Storage](/smart-contracts/storage) for the set codec and limits, and
[Simulated responses](/api/dry-runs#response-shape) for the response envelope.

## Transaction Isolation

Writes and events remain buffered while a transaction executes.

- Successful execution contributes its effects to the block transition.
- A failed assertion, runtime error, or out-of-chi condition discards the
  transaction's application writes and events.
- A failing nested contract call rolls back the entire transaction, including
  earlier effects from its caller.

Reads see writes already made by the same transaction. An internal bounded
cache avoids repeated database reads without changing the committed state
model.

## Block Commit

At the end of a block, accepted state changes, nonce state, height, block time,
and the state-root marker are committed atomically in LMDB. The LMDB marker is
authoritative after restart; auxiliary metadata files are repairable copies.

The application computes a 32-byte Merkle root over canonical consensus state.
Each leaf commits to a consensus key and the exact bytes stored for its value
(the canonical V2 storage encoding), so two states hash alike only when they
store the same values: a datetime and its text, or bytes and equal text, are
different leaves. Malachite records that `app_hash` in the next block header. Validators that
execute the same block differently produce a different root and cannot remain
aligned with the network.

### State root format

The root (`xian-state-root-v4`) is a binary Merkle trie over the hashed keys.
It depends only on the set of keys and stored values, not on write order:

- each key has a 256-bit path, `sha256("xian-state-root-v4:path:" | key)`,
  read from the most significant bit; bit `d` picks the side at depth `d`
  (0 left, 1 right)
- a leaf is `sha256("xian-state-root-v4:leaf:" | len8(key) | key | len8(stored) | stored)`,
  with `len8` a big-endian 64-bit length and `stored` the exact stored bytes;
  a stored JSON `null` counts as an absent key
- the entries whose paths share a `d`-bit prefix hash to
  `sha256("xian-state-root-v4:empty")` when there are none, to their leaf when
  there is one, and otherwise to
  `sha256("xian-state-root-v4:node:" | left | right)` over the two halves
  split by bit `d`; the root is this hash for all entries

The trie is about `log2(keys)` levels deep. Making one key `k` levels deeper
requires grinding about `2^k` keys, and no path exceeds 256 levels, so the
hashing work of a block is bounded by its writes.

## Queries

Direct state queries read committed state, not an in-flight transaction:

```text
/get/currency.balances:alice
```

Use direct ABCI state queries for authoritative current values. BDS history
and GraphQL are derived indexed views and may lag finalization briefly.

For a string value, the raw ABCI response has `info: "str"` and base64-encoded
UTF-8 in `value`. An empty string has `value: ""`. A literal NUL string has
`value: "AA=="` with that same type marker. Both are stored values. Missing
state returns `value: null`. Check the response code before decoding the
value. The Python and JavaScript SDKs preserve the
typed strings and return `None` or `null` for missing state.

The direct query API serves current state. For the node's `abci_query`:

- omit `height` or use `height=0` to select the latest committed state
- an explicit height must equal the node's latest committed height; earlier,
  future, and negative heights return a nonzero response code with an explanation
- keep `prove=false`; Merkle proof requests return an unsupported-query error

The ABCI response's `height` identifies Xian's committed application height
`H`, including when the query returns an error. It is `0` before the first
block is committed. The corresponding `app_hash` appears in Malachite block
`H + 1`; response height does not refer to that later header.

An explicit latest height can become unavailable if another block commits
before the request is handled. Use `height=0` for current reads and inspect the
returned height. For historical changes, use BDS state-history routes; those
are indexed records, not historical VM execution. BDS rows carry their own
block heights, and the response envelope's height does not mean the indexer
has caught up to that height.

## Related Pages

- [Storage Overview](/smart-contracts/storage)
- [Transaction Lifecycle](/concepts/transaction-lifecycle)
- [REST API](/api/rest)
