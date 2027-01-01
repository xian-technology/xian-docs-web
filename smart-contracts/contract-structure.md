# Contract Structure

A Xian contract is a single Python module. The normal pattern is:

1. module-level declarations
2. an optional `@construct` function
3. one or more `@export` functions
4. private helper functions

## Module-Level Declarations

Persistent state and events are declared at module scope:

```python
balances = Hash(default_value=0)
owner = Variable()
metadata = Hash()

TransferEvent = LogEvent("Transfer", {
    "from": indexed(str),
    "to": indexed(str),
    "amount": (int, decimal),
})
```

Module scope is also where contract imports live. Runtime modules such as
`hashlib`, `datetime`, `random`, `importlib`, `crypto`, and `decimal`
are injected automatically and do not need `import` statements:

```python
import currency

def commitment(label: str):
    return hashlib.sha3_text(label)
```

Do not put executable setup logic at module scope. Initialization belongs in
`@construct`.

## Constructor

The `@construct` function runs once at submission time.

```python
@construct
def seed(initial_supply: int = 1_000_000):
    owner.set(ctx.caller)
    balances[ctx.caller] = initial_supply
```

Rules:

- only one constructor is allowed
- constructor parameters do not need annotations
- the constructor is not callable after deployment
- constructor work is metered and must stay deterministic

## Exported Functions

`@export` defines the public API of the contract.
Exported function names and explicit named parameters start with an ASCII
letter. Subsequent characters may be ASCII letters, digits, or underscores.
This keeps the public API callable through a transaction.

```python
@export
def transfer(amount: decimal, to: str):
    assert isinstance(to, str) and to.strip(), "Recipient is required"
    assert amount > 0, "Amount must be positive"
    assert balances[ctx.caller] >= amount, "Insufficient balance"
    balances[ctx.caller] -= amount
    balances[to] += amount
```

You can also opt into runtime type enforcement for a specific export:

```python
@export(typecheck=True)
def summarize(items: list[int]) -> int:
    return len(items)
```

Rules:

- a contract must expose at least one `@export`
- every exported argument must have a whitelisted annotation
- exported return annotations are allowed when they use a whitelisted type
- only one decorator is allowed per function
- `@export(typecheck=True)` is a valid single-decorator export form

Whitelisted annotation types are:

```python
str, int, decimal, bool, bytes, bytearray, dict, list, set, frozenset, Any
datetime.datetime, datetime.timedelta
```

Subscripted container forms are allowed too, as long as the base type is one of
those whitelisted types.

## Private Helpers

Functions without decorators are private to the contract module:

```python
def calculate_fee(amount: decimal) -> decimal:
    return amount * 0.01

@export
def transfer_with_fee(to: str, amount: decimal):
    assert isinstance(to, str) and to.strip(), "Recipient is required"
    assert amount > 0, "Amount must be positive"
    assert balances[ctx.caller] >= amount, "Insufficient balance"
    fee = calculate_fee(amount)
    balances[ctx.caller] -= amount
    balances[to] += amount - fee
```

Private helpers:

- can be called only inside the same contract
- do not need annotations
- must obey the same sandbox rules
- cannot be nested inside another function

## Naming Rules

The linter rejects names that start or end with `_`:

- `_private`
- `name_`
- `__dunder__`

That rule exists to block Python internals and avoid sandbox escapes.

Names on chain are limited to 64 characters, including the prefix.

- deployed contract names must start with `con_` unless they are seeded system
  contracts
- deployed contract names must start with a lowercase ASCII letter
- deployed contract names may contain only lowercase ASCII letters, digits, and
  underscores
- special characters such as `.`, `:`, `-`, and spaces are rejected
- the special identifier `rt` is reserved
