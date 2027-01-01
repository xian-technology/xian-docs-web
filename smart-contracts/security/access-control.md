# Access Control Patterns

Access control starts with choosing the correct caller identity.

| Value | Meaning |
| --- | --- |
| `ctx.caller` | immediate account or contract calling this function |
| `ctx.signer` | original account that signed the transaction |

Use `ctx.caller` for ordinary authorization. Use `ctx.signer` only when the
original external account is intentionally the authority.

## Owner Check

```python
owner = Variable()
config = Hash()

@construct
def seed():
    owner.set(ctx.caller)

@export
def set_config(key: str, value: str):
    assert ctx.caller == owner.get(), "Only owner"
    config[key] = value
```

This application-owned variable is separate from runtime `ctx.owner` metadata.
An application owner affects only functions that check it; a configured
runtime owner is enforced by the execution layer for both transaction entry
calls and cross-contract calls. The runtime compares the owner to the immediate
caller: the sending account at entry, or the calling contract in a nested call.
The original signer does not bypass that check. An owner of `None` leaves the
contract publicly callable, subject to its own application checks.

Runtime ownership changes go through the authorized
`submission.change_owner(...)` surface. An owner contract can delegate a change
through that surface, provided its own exported function authorizes the caller.
See [Runtime Ownership](/smart-contracts/context#runtime-ownership).

## Direct Calls Only

Reject contract-mediated calls when the operation must come directly from the
signing account:

```python
claimed = Hash(default_value=False)

@export
def claim():
    assert ctx.caller == ctx.signer, "Direct call required"
    assert not claimed[ctx.caller], "Already claimed"
    claimed[ctx.caller] = True
```

## Allowances

Delegated token spending uses the owner and immediate spender as a two-part
key:

```python
balances = Hash(default_value=0)
approvals = Hash(default_value=0)

@export
def approve(amount: decimal, to: str):
    assert isinstance(to, str) and to.strip(), "Spender is required"
    assert amount >= 0, "Amount must be non-negative"
    approvals[ctx.caller, to] = amount

@export
def transfer_from(amount: decimal, to: str, main_account: str):
    assert isinstance(to, str) and to.strip(), "Recipient is required"
    assert isinstance(main_account, str) and main_account.strip(), "Owner is required"
    assert amount > 0, "Amount must be positive"
    assert approvals[main_account, ctx.caller] >= amount, "Not approved"
    assert balances[main_account] >= amount, "Insufficient balance"
    approvals[main_account, ctx.caller] -= amount
    balances[main_account] -= amount
    balances[to] += amount
```

## Roles and Delayed Actions

For multiple roles, store an explicit boolean or role value per account and
check it in every privileged export. For high-impact changes, store the exact
pending action and authorize and validate it again at execution. If a minimum
challenge period is required, derive its unlock time from a
[successor anchor](/concepts/time-and-blocks#financial-timer-anchors); the
request block's `now` can be stale after an idle gap.

Multi-signature and governance designs require more than counting approvals:
freeze the eligible signer set and threshold for each proposal, prevent repeat
votes, bind approvals to an exact action, and make execution one-time.

## Checklist

- authorize every privileged path with `ctx.caller`
- document any deliberate use of `ctx.signer`
- distinguish application ownership from runtime ownership
- bind approvals to an exact owner, spender, action, and scope
- test direct calls, contract calls, duplicate approvals, and role changes
