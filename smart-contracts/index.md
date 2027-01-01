# Smart Contracts

Write Xian contracts in a restricted subset of Python. The native VM runs
each call with persistent storage, explicit host operations and a chi budget.
Start with [a runnable counter](/getting-started/first-contract).

Use the [Numbers, division and rounding](/smart-contracts/numbers) reference for contract amounts, settlement precision and wire values.

## What Makes Xian Contracts Different

- **Python syntax, chain-safe semantics**: contracts look like normal Python
  modules, but only a restricted subset is allowed.
- **Deterministic execution**: the runtime rejects language features that would
  make validator results diverge.
- **Persistent state primitives**: `Variable`, `Hash`, `ForeignVariable`,
  `ForeignHash`, and `LogEvent` are the storage/event building blocks.
- **Metered execution**: compute and storage both consume chi.
- **Explicit imports**: import deployed contracts by name. The VM provides
  [standard library helpers](/smart-contracts/stdlib/) directly.

## Contract Anatomy

Every contract is a single module with module-level declarations, an optional
constructor, and one or more exported functions:

```python
balances = Hash(default_value=0)
owner = Variable()

@construct
def seed():
    owner.set(ctx.caller)
    balances[ctx.caller] = 1_000_000

@export
def transfer(amount: decimal, to: str):
    assert isinstance(to, str) and to.strip(), "Recipient is required"
    assert amount > 0, "Amount must be positive"
    assert balances[ctx.caller] >= amount, "Insufficient balance"
    balances[ctx.caller] -= amount
    balances[to] += amount
```

## Deployment Names

Publicly submitted contract names must start with `con_`, contain only
lowercase ASCII letters, digits, and underscores, and be at most 64 characters
including the prefix. For example, `con_token` and `con_token_v2` are valid;
`con_Token` is not. Built-in contracts such as `currency` use reserved names
outside public submission.

## Rules To Remember

- module-level state declarations and imports are allowed
- at least one `@export` function is required
- exported function arguments must be annotated
- exported function return annotations are allowed, but only with the same
  whitelisted types accepted for arguments
- the VM checks numeric arguments and results on every export. Enable full annotation checks with
  `@export(typecheck=True)`
- identifiers inside contract source starting or ending with `_` are rejected
- classes, nested functions, `try/except`, `lambda`, `async`, `yield`, and
  `from x import y` are rejected

## Quick Links

- [Contract Structure](/smart-contracts/contract-structure)
- [Functions](/smart-contracts/functions)
- [Context Variables](/smart-contracts/context)
- [Events](/smart-contracts/events)
- [Valid Code & Restrictions](/smart-contracts/valid-code)
- [Value Methods](/smart-contracts/value-methods)
- [Storage](/smart-contracts/storage)
- [Standard Library](/smart-contracts/stdlib/)
- [Imports & Interfaces](/smart-contracts/imports/)
- [Contract Standards](/smart-contracts/standards/)
- [Contract Library](/smart-contracts/contract-library)
- [Curated Multi-Token Staking](/smart-contracts/staking)
- [Testing](/smart-contracts/testing/)
- [Security](/smart-contracts/security/)
