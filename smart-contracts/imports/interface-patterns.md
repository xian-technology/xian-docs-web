# Interface Patterns

`importlib.enforce_interface(...)` lets a contract validate another contract's
shape before using it. The first argument can be either an imported contract
module or a contract name string.

## Example

```python
token = importlib.import_module("con_token")

ok = importlib.enforce_interface(
    token,
    [
        importlib.Func("transfer", args=("amount", "to")),
        importlib.Var("balances", Hash),
    ],
)

assert ok, "Token does not satisfy the expected interface"
```

If you do not need the module object for anything else, you can pass the
contract name directly:

```python
ok = importlib.enforce_interface(
    "con_token",
    [
        importlib.Func("transfer", args=("amount", "to")),
        importlib.Var("balances", Hash),
    ],
)
```

## Variable Markers

Use the storage type name itself as the second argument to `importlib.Var`.
Do not quote it and do not pass a constructed storage object.

Supported storage markers are:

| Marker | Interface requirement |
|--------|-----------------------|
| `Variable` | local `Variable` storage |
| `Hash` | local `Hash` storage |
| `ForeignVariable` | foreign `Variable` storage |
| `ForeignHash` | foreign `Hash` storage |
| `LogEvent` | declared event schema |

The compiler preserves these markers in the Xian VM artifact, and the runtime
resolves them as interface type markers when the contract executes.

## Descriptor values

`importlib.Func` and `importlib.Var` create distinct descriptor objects. They
support constructor aliases and `isinstance` checks against their respective
classes. A dictionary containing similar fields is not a descriptor.

| Descriptor | Public fields | Match operation |
|------------|---------------|-----------------|
| `Func(name, args=(), private=False)` | `name`, `args` | `descriptor.is_of(function)` |
| `Var(name, t)` | `name`, `type` | `descriptor.is_of(storage)` |

A private function descriptor prefixes its name with `__`; a variable
descriptor always adds that prefix. There is no separate `private` field.
Checking a private function does not make it externally callable.

Use a **tuple** for function argument names. The function match compares the
name and positional parameter names exactly. Only compiler-admitted signatures
can be used. Defaults and annotations do not affect the match; keyword-only
parameters, `*args`, and `**kwargs` are excluded. A list is preserved as a
list and does not match the tuple of parameter names.

Descriptor fields can be changed after creation, and aliases see the change.
Two descriptors with the same fields are not equal. They cannot be members of a
set.

## Custom Metadata Predicates

A custom predicate receives one immutable `InterfaceSubject` describing the
member being checked. It receives no live foreign function or storage object.
For example, the inspecting contract can require a particular transfer shape:

```python
def check_transfer(subject):
    return (
        subject.kind == "function"
        and subject.name == "transfer"
        and subject.args == ("amount", "to")
    )

@export
def check_token(contract: str):
    token = importlib.import_module(contract)
    interface = importlib.Func("transfer")
    interface.is_of = check_transfer
    return importlib.enforce_interface(token, [interface])
```

The subject exposes only these fields:

| Field | Function subject | Storage subject |
|-------|------------------|-----------------|
| `kind` | `"function"` | `"storage"` |
| `name` | Canonical function code name, including a private `__` prefix when present | Inspected storage binding name; for example, `Var("balance", Variable)` inspects `"__balance"` |
| `args` | Tuple of positional parameter names | `None` |
| `storage_type` | `None` | One of `"Variable"`, `"Hash"`, `"ForeignVariable"`, `"ForeignHash"`, `"LogEvent"` |

A predicate takes one argument and its result is read as true or false. It runs
in the inspecting contract, with that contract's caller, permissions and chi
budget. An error in it fails the transaction. A predicate that returns false only
fails the interface check, so use `assert` if that should stop the call.

The subject is read-only. It cannot call the inspected function, and it cannot be
stored, returned or passed to another contract. Copy the fields you need.

## Limits

- Descriptors can be passed between contracts during one execution, but not
  stored, emitted or returned as a transaction result.
- A storage marker describes storage and cannot create it. See
  [Storage Overview](/smart-contracts/storage#declarations-and-storage-authority).
- `Func.is_of` works on contract functions. Most built-in functions and classes
  raise an error.
- An ordinary contract cannot deploy through low-level helpers. Call
  [`submission.submit_contract(...)`](/reference/submission-internals#important-constraints).

## Checking an interface safely

Interface checks do not grant permissions or replace access control. An
existing non-`None` attribute that is neither a function nor storage can satisfy
a name check. Checks use
initialized module values, including computed values. Circular module
initialization is rejected. If you will call an
exported function dynamically, check `importlib.has_export(contract_name,
function_name)` as well as its interface. A successful interface check does
not validate the function's implementation or authorization rules.
