# Your First Smart Contract

Use `ContractingClient` to compile and test contracts without running a node.

## Install

Follow [Contract-only setup](./dev-environment#contract-only-setup) and stay in the `xian-contracting` directory. The `xian-tech-contracting` package provides the `contracting` import.

## Contract and Test

Create `test_counter.py`:

```python
import pytest

from contracting.local import ContractingClient


def counter_contract():
    count = Variable()
    owner = Variable()

    @construct
    def seed():
        count.set(0)
        owner.set(ctx.caller)

    @export
    def increment() -> int:
        count.set(count.get() + 1)
        return count.get()

    @export
    def reset():
        assert ctx.caller == owner.get(), "Only the owner can reset"
        count.set(0)


@pytest.fixture
def client(tmp_path):
    with ContractingClient(storage_home=tmp_path) as local:
        local.submit(counter_contract, name="con_counter")
        yield local


def test_increment(client):
    counter = client.get_contract_proxy("con_counter")
    assert counter.increment() == 1
    assert counter.increment() == 2


def test_only_owner_can_reset(client):
    counter = client.get_contract_proxy("con_counter")
    counter.increment()
    with pytest.raises(AssertionError, match="Only the owner"):
        counter.reset(signer="alice")
    assert counter.increment() == 2
    counter.reset()
    assert counter.increment() == 1
```

Run it from the checkout's environment, naming the file (a bare `pytest` there
runs the checkout's own test suite):

```bash
uv run --no-sync pytest -q test_counter.py
```

Expect `2 passed`. The default signer (`sys`) deploys the contract and becomes its owner. Alice’s failed reset leaves the count intact. The owner can reset it.

`Variable` stores durable contract state. `@construct` runs once at deployment,
and `@export` marks externally callable functions. Failed assertions roll back
the transaction's writes and events.

## Next Steps

- [Contract Structure](/smart-contracts/contract-structure)
- [Storage](/smart-contracts/storage)
- [Testing](/smart-contracts/testing/)
- [Deploying and Interacting](/getting-started/deploying)
