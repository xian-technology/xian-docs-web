# Inspecting Return Values & Events

A contract proxy returns the export’s result directly. Use
`return_full_output=True` to inspect the execution status, result and events
together. Save the two blocks below in `test_receipts.py` in your
[contract environment](/getting-started/dev-environment#contract-only-setup).

## Return Values

```python
import pytest
from contracting.local import ContractingClient


def token_with_events():
    balances = Hash(default_value=0)

    Transfer = LogEvent("Transfer", {
        "from": indexed(str),
        "to": indexed(str),
        "amount": (int, decimal),
    })

    @construct
    def seed():
        balances[ctx.caller] = 1000

    @export
    def balance_of(address: str):
        return balances[address]

    @export
    def transfer(amount: decimal, to: str):
        assert isinstance(to, str) and to.strip(), "Recipient is required"
        assert amount > 0, "Amount must be positive"
        assert balances[ctx.caller] >= amount, "Insufficient balance"
        balances[ctx.caller] -= amount
        balances[to] += amount
        Transfer({"from": ctx.caller, "to": to, "amount": amount})


@pytest.fixture
def token(tmp_path):
    with ContractingClient(storage_home=tmp_path) as client:
        client.submit(token_with_events, name="con_token")
        yield client.get_contract_proxy("con_token")


def test_return_values(token):
    assert token.balance_of(address="sys") == 1000
    assert token.transfer(to="alice", amount=100) is None
    assert token.balance_of(address="alice") == 100
```

An export without a `return` statement returns `None`. A return annotation
does not convert the result. For exact decimal comparisons use Python’s
`Decimal` constructed from text. See [numeric results](/smart-contracts/numbers).

## Checking Events

```python
def test_event(token):
    output = token.transfer(to="alice", amount=100, return_full_output=True)
    assert output["status_code"] == 0
    assert output["result"] is None
    event, = output["events"]
    assert event["event"] == "Transfer"
    assert event["data_indexed"] == {"from": "sys", "to": "alice"}
    assert event["data"]["amount"] == 100


def test_rejected_transfer(token):
    with pytest.raises(AssertionError, match="Insufficient balance"):
        token.transfer(to="alice", amount=1001)
    output = token.transfer(to="alice", amount=1001, return_full_output=True)
    assert output["status_code"] != 0
    assert not output["events"]
    assert token.balance_of(address="sys") == 1000
    assert token.balance_of(address="alice") == 0
```

Run `uv run --no-sync pytest -q test_receipts.py`. Each test starts from
the same initial supply in a separate store.

## Handling Failures

A failed contract assertion raises `AssertionError` on a normal proxy call.
With full output, check `status_code` before using `result`. Execution rolls
back contract writes and events on failure.

If an export declares a keyword such as `signer`, `environment`, or `metering`,
the proxy passes that keyword to the contract. Set the transaction defaults on
`ContractingClient` separately, or call `client.executor.execute` with the
contract arguments in `kwargs` and the transaction sender in `sender`.
