# Chi Cost Table

These costs describe the native `xian_vm_v2` runtime with execution revision
`xvm-execution-23` and gas schedule `xvm-gas-8`. Use readonly simulation
against the target node for a complete operation estimate.

## Accounting

```text
execution_chi = (raw_meter_cost // 1000) + 5
minimum = max(min_tx_chi, ceil(signed_wire_bytes / bytes_per_chi))
used = max(execution_chi, minimum)
```

The [transaction minimums](/concepts/chi#transaction-minimums) apply to
successful and failed metered transactions. A budget below the minimum fails
admission. Execution stops at the supplied limit. Paid receipts include the
[unused-chi charge](/concepts/chi#unused-chi-charge) in `chi_used`. The chain's fee
policy caps that limit at `max_tx_chi` (200,000 chi by default), and the VM
never runs one V2 transaction past 1,000,000 chi; see
[Resource Limits](#resource-limits).

| Item | Raw cost |
| --- | ---: |
| storage read | 2 per encoded key/value byte |
| first module load in a transaction, before preparation | storage-read tariff for canonical IR bytes and encoded keys |
| storage write | 25 per encoded key/value byte |
| submitted transaction | 1 per byte |
| returned value | 25 per encoded byte, as a write |
| cross-contract dispatch | 10,000 per call, plus called work |
| contract deployment | 15,000,000 plus 100 per submitted source byte, charged before compiling (a source that fails to compile pays it too) |

VM computation and host operations use deterministic policy constants, not
measured execution time. Validators must use
matching runtime policies. See the [upgrade procedure](/node/upgrading).

Module initialization also charges for building interface metadata and the
public callable catalog from binding names and function signatures. Interface
inspection and imported callable lookup charge for the metadata they read;
following imported function aliases is bounded. These costs apply
even when a module's interface is inspected before any exported function is
called. Simulation includes this initialization work.

Module reads consume the transaction's shared budget before IR parsing or
import traversal, including dynamic imports. A module is charged once per
transaction, and a warm node cache does not change that charge or the result.

Events charge for validating and copying their declaration schema and for
validating each emitted payload, in addition to emission and encoded-value
costs. Larger schemas and values require more work. An out-of-chi failure
discards the event and tentative writes.

## Element work

V2 charges work that grows with the size of a value inside a single operation,
in addition to the operation's own cost. Each unit of element work costs 24 raw
chi:

| Element work | Units |
| --- | ---: |
| value comparison, including each dictionary key comparison and each comparison made by `in`, `index`, `count`, `==` and `<`; identical members count too | 1 per comparison |
| copying a container (list, tuple, set, dict) | 1 per member copied |
| copying text or binary data, including the key a set builds for each member | 1 per 64 bytes |
| iterating text or bytes (`for`, `list()`, `bytes()`, `map`, `filter`, `''.join(text)`, ...) | 1 per character or byte yielded |
| comparing text or bytes (`==`, `<`, sorting) | 1 per 128 compared bytes |
| allocating a container | 1 per member |
| a value crossing a contract boundary (storage writes, return values, events, cross-contract and host arguments) | 1 per member copied, 1 per 64 bytes of text or binary data |

String operations count units by size: receiver, arguments and output.

| String operation | Units |
| --- | ---: |
| searching or copying: `find`, `count`, `in`, `replace`, `split(sep)`, `join`, slicing, indexing, `decimal(text)` | 1 per 8 bytes |
| per-character work: `upper`, `lower`, `isalpha`, `isdigit`, `islower`, `isalnum`, `split()`, `int(text)` | 1 per 2 bytes |

Pending units are charged before the next expression or statement. One
operation may accumulate at most 2^20 uncharged units; beyond that the
transaction fails with `operation exceeds the element work limit`. Units are
counted before the work they pay for: once the remaining chi cannot cover
them, the transaction fails with `Out of chi.` before the copy or scan is
made. A list holding many references to one large text is cheap to build,
but every copy of it (a storage write, a return value, a set key, a joined
text) pays for each reference in full.

A function called by a builtin (`map`, `filter`, `sorted(key=...)`,
`min`/`max(key=...)` and interface predicates) pays the 5,000 raw
call-dispatch cost on every call, like the same call written in the
contract.

Copies are therefore not free. `items += [x]` builds and copies a new
list on every call, so growing a list that way in a loop costs chi quadratic in
its length; use `items.append(x)`, which does not copy. Calling string methods
repeatedly on a long text costs chi in proportion to its length each time;
split or slice it once and work on the pieces.

### Dictionaries

V2 dictionaries keep a hash index. A lookup, `in`, `get`, insert, overwrite,
`setdefault`, each `update` entry, `pop` and `popitem` hashes the key (one unit
per key node and per 8 hashed bytes), compares it only with entries that have
the same hash (one unit each) and changes the dictionary in place. Their cost
therefore does not grow with the size of the dictionary. Removing an entry also
costs one unit per 16 later entries it moves up. Dictionary displays,
comprehensions, `dict()`, `fromkeys()` and `|` build through the same index.

Insertion order, iteration and errors are unchanged. Equal keys hash equally:
integers by value (`True` and `1` are different keys in V2), text and bytes by
content, tuples by their items and frozensets by their size. Each indexed
entry also counts 40 more bytes toward the heap limit.

### Whole-hash scans

`Hash.all()`, `Hash.clear()` and `clone_from` charge 2,560 raw chi for each
entry they visit, on top of the storage read bytes. Prefer keyed access and
paginated designs over scanning a whole hash.

## V2 arithmetic

These additional raw units apply on top of ordinary VM evaluation and dispatch. Integer power depends on the bit length of the exponent.

| Operation | Additional raw units |
| --- | ---: |
| Binary numeric operation handled by V2, except power | 96 |
| Integer `**` or two-argument `pow` | 96 × (1 + exponent bit length), capped at 512 bits |
| `sqrt` or `quantize` | 96 |
| `mul_div_floor` or `mul_div_ceil` | 192 |

## Fee Conversion

| Setting | Value |
| --- | ---: |
| VM base cost | 5 chi |
| transaction minimum (genesis) | 250 chi |
| signed wire size minimum (genesis) | 1 chi per started 16 bytes |
| unused-chi charge (paid mode) | 50% of `chi_supplied - used`, rounded down |
| initial paid-mode conversion in canonical bundles | 500 chi per XIAN (0.002 XIAN per chi) |

The effective conversion rate is on-chain at `chi_cost.S:value` and can be
changed by validator governance. Genesis and governance updates require a
positive integer rate no larger than `10**61 - 1`. Paid fees use
`chi_used / chi_rate`, where a
paid receipt's `chi_used` includes the
[unused-chi charge](/concepts/chi#unused-chi-charge) (burned, not rewarded).

In `free_metered` mode the runtime reports execution chi without the unused-chi
charge and creates no execution-fee debit or fee-derived reward.

## Resource Limits

| Limit | Value |
| --- | ---: |
| metered storage-write byte budget | less than 128 KiB per transaction across all calls and constructors, including encoded keys, values and event fields. Deployment metadata is billed separately. |
| returned value of the entry function | less than 128 KiB, encoded |
| submitted contract source | 128 KiB |
| modules prepared by one transaction, including imports | 512 |
| combined canonical IR prepared by one transaction | 16 MiB |
| list or tuple built from an iterable or by repetition (`range(...)` itself is lazy) | 131,072 entries |
| bounded binary allocation and string repetition | 128 KiB |
| chain per-transaction chi cap (`max_tx_chi`, default) | 200,000 |
| chain per-block chi cap (`max_block_chi`, default) | 3,000,000 |
| VM ceiling for one V2 transaction (`max_tx_chi` in `runtime_info()`) | 1,000,000 |
| node simulation chi budget | the chain's `max_tx_chi`, lowered by the optional `simulation_max_chi` |

The chain caps are part of the genesis fee policy; see
[Chi and Metering](/concepts/chi#chain-chi-caps). The block cap counts the chi
each transaction supplies, not the chi it uses.

The module-count and IR-byte limits also apply when metering is disabled.
Block-local module caches retain at most 512 modules and 16 MiB of IR; cache
eviction does not change transaction costs or behavior.

Sequence entry counts and encoded byte counts are different units. A list of
large values can cost much more than a list of the same length containing
small integers. A value that crosses the VM boundary (a return value, a stored
value, a cross-contract argument) is copied in full, every reference to a shared
object included, so its copy is bounded like the VM heap (128 MiB); a larger one
fails with `VM value traversal limit exceeded`. The receipt carries the return
value as it carries the state writes, so return bytes are priced like write
bytes: no block's receipts outgrow what its chi pays for.

## Hashing and Signatures

Every invocation has the ordinary 5,000 raw-unit call-dispatch cost. The table
below lists **additional** work charges. Direct calls, function aliases and
iterator callbacks each charge these once per invocation; surrounding argument,
iteration, storage and transaction work is charged separately.

| Operation | Additional fixed raw cost | Additional byte cost |
| --- | ---: | ---: |
| `hashlib.sha256_text` | 0 | 2 per UTF-8 byte |
| `hashlib.sha3_text` | 0 | 4 per UTF-8 byte |
| `hashlib.sha256_hex` | 0 | 4 per encoded input byte |
| `hashlib.sha3_hex` | 0 | 6 per encoded input byte |
| `hashlib.sha256` | 0 | 4 per raw input byte |
| `hashlib.sha3` | 0 | 6 per raw input byte |
| `crypto.verify_account` | 645,000 | 8 per message UTF-8 byte |
| `crypto.verify` | 95,000 | 4 per message UTF-8 byte, plus 2 per encoded key/signature byte |
| `crypto.verify_ml_dsa_65` | 500,000 | 4 per message UTF-8 byte, plus 2 per encoded key/signature byte |
| `crypto.key_is_valid` | 0 | 0; wrong-length inputs return `False` without a payload copy |

The total invocation base is 100,000 raw units for Ed25519 and 505,000 for ML-DSA-65
before the byte charge. Hash and crypto work is charged before payload copying,
hex classification, decoding and verification. Inputs rejected by an immediate
length check do not incur a proportional charge for work that was never done.
Admitted malformed inputs pay for their work, and an out-of-chi failure rolls
back tentative writes and events.

Text hashing and verification messages are capped at 1 MiB of UTF-8 bytes.
Explicit hex hashing accepts at most 2 MiB of encoded input (1 MiB decoded).
`hashlib.sha256` and `hashlib.sha3` accept at most 2 MiB of raw input, then either 1 MiB decoded
hex or 1 MiB fallback text. Their charge includes raw whitespace and failed hex
classification. Ed25519 keys and signatures are capped at 64 and 128 encoded bytes.
ML-DSA-65 keys and signatures are capped at 3,904 and 6,618 encoded bytes. These admission limits also apply when metering is disabled,
and the local Python bridges enforce the same limits. They do not impose a
universal limit on strings created by other operations.

See [Hashlib](/smart-contracts/stdlib/hashlib) and
[Crypto](/smart-contracts/stdlib/crypto) for input rules and examples.

## Native private payments

Pool fees cover verification and reads of the referenced notes. Choose the
chi budget locally for deposits, payments, and withdrawals. Keep the payment
record on the device until broadcast. Estimate public allowance calls
separately. An allowance estimate shares the fee payer, pool and public
allowance amount with the validating node. The exact allowance and deposit
are two paid transactions.

The [terminal wallet examples](/tools/xian-wallet-cli#private-xian) supply
5,600 chi for a deposit and 43,800 for a payment or withdrawal. These
are example limits. At 500 chi per XIAN they reserve 11.2 and 87.6 XIAN,
respectively. A 100,871-byte payment has a 6,305-chi size minimum.
Execution can cost more. See the [fee calculation](/concepts/chi#accounting)
and check the [network caps](/concepts/chi#chain-chi-caps) before signing.

## Optimization

- cache repeated state reads in local variables
- keep keys and stored values compact
- avoid unnecessary writes and cross-contract calls
- paginate scans and bound returned collections
- simulate ordinary contract calls before choosing a chi limit

See [Chi and Metering](/concepts/chi) for the fee modes and
[Estimating Chi](/api/dry-runs) for simulation.
