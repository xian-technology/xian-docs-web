# Unit Testing with ContractingClient

`ContractingClient` compiles and executes contracts locally on the native V2 VM
without a node. Use it to call exports, change signers, inspect state, and test
rollback under `xian_vm_v2`.

## Setup

Save the first two blocks as `test_token.py` in the [contract environment](/getting-started/dev-environment#contract-only-setup). Run `uv run --no-sync pytest -q test_token.py`. The remaining snippets belong inside `test_transfer`.

```python
import pytest

from contracting.local import ContractingClient


@pytest.fixture
def client(tmp_path):
    with ContractingClient(storage_home=tmp_path) as local:
        yield local
```

## Submit and Call

When you pass a Python function to `submit()`, the client extracts its body as
contract source and preserves whitespace inside multiline string literals.

```python
def token_contract():
    balances = Hash(default_value=0)

    @construct
    def seed(initial_supply: int):
        balances[ctx.caller] = initial_supply

    @export
    def transfer(amount: decimal, to: str):
        assert isinstance(to, str) and to.strip(), "Recipient is required"
        assert amount > 0, "Amount must be positive"
        assert balances[ctx.caller] >= amount, "Insufficient balance"
        balances[ctx.caller] -= amount
        balances[to] += amount

    @export
    def balance_of(address: str) -> decimal:
        return balances[address]


def test_transfer(client):
    client.submit(
        token_contract,
        name="con_token",
        constructor_args={"initial_supply": 1_000},
    )
    token = client.get_contract_proxy("con_token")

    token.transfer(to="alice", amount=100)

    assert token.balance_of(address="alice") == 100
    assert client.get_var("con_token", "balances", arguments=["sys"]) == 900
```

`client.lint()` and `client.compile()` use the Python function's name to
check for self-imports. To check source text against the name you intend to
deploy, call `client.build_contract_artifacts(source, name="con_token")`.
Choose a name matching `[a-z][a-z0-9_]{0,63}`. For signers other than `sys`,
start the name with `con_`.

To test a deadline, pass `now=Datetime(...)` on a proxy call. This overrides
the client's default clock for that call only. A `now` value in an explicit
call environment takes precedence. If the exported function declares a
`now` parameter, use the environment to set the clock and pass the function
argument separately.

The default signer is `sys`. Override it for a call when testing another
account:

```python
token.transfer(to="bob", amount=25, signer="alice")
```

A proxy captures `client.signer` when the proxy is created. If you change the
client-wide signer instead, create a new proxy afterward.

## Direct State Helpers

Use direct state access only for assertions and controlled test setup:

```python
balance = client.get_var("con_token", "balances", arguments=["alice"])

client.set_var("con_token", "balances", arguments=["alice"], value=500)
```

These helpers are local-test APIs, not network mutation endpoints.

## Test Failures and Rollback

```python
with pytest.raises(AssertionError, match="Insufficient balance"):
    token.transfer(to="bob", amount=10_000)
```

After a failed call, assert that state and emitted events were not partially
committed.

## Metering

Pass `metering=True` when a test needs local chi measurements. Treat those
values as regression signals; use node simulation for estimates against the
effective network runtime and configuration.

## Isolation

Use the `tmp_path` fixture to give each test its own database. `flush()` clears the entire selected store and reloads the submission contract.

When you pass an existing driver to `ContractingClient`, a missing
`submission` contract can only be installed on a clean driver. With pending
writes the client refuses initialization and leaves the writes untouched.
Commit or roll them back yourself, or pass `submission_filename=None` to skip
installation. If `submission` is already installed you can open a client
without resolving the pending writes first.

To preview a local call, use `with driver.discarding_changes():` on the
client's driver. Inspect the result inside the block. When the block exits,
the driver restores the pending state it had on entry, even if the call
raised an exception. Events from the preview stay out of the block receipt.
You can call another contract during a preview. Keep a single preview
scope open per driver and commit only after leaving it.

## Related Pages

- [Your First Smart Contract](/getting-started/first-contract)
- [Measuring Chi Costs](/smart-contracts/testing/chi-costs)
- [Multi-Contract Testing](/smart-contracts/testing/multi-contract)
