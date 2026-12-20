# Testing

`ContractingClient` is the standard local test runtime for Xian contracts.

It lets you submit contracts, call exported functions, inspect state, and
exercise contract interactions without running a full node.

The client compiles and executes contracts under `xian_vm_v2`, the same numeric
and language rules used by the node. Each test can pass its own temporary
`storage_home` to start with clean state. Node simulation uses the target chain’s
state and transaction context for fee estimates.

Proxies expose the same exported functions that a transaction can call. Test
private helpers through an exported function.

## Run a test

Use the [contract environment](/getting-started/dev-environment#contract-only-setup).
Save the following as `test_read.py` and run `uv run --no-sync pytest -q test_read.py`.

```python
from contracting.local import ContractingClient


def test_read(tmp_path):
    source = """
@export
def read() -> int:
    return 42
"""
    with ContractingClient(storage_home=tmp_path) as client:
        client.submit(source, name="con_example")
        assert client.get_contract_proxy("con_example").read() == 42
```

Use a distinct `storage_home` for each test. Without an explicit store,
the client refuses to open a database marked with a node execution policy.
Keep explicit test paths separate from node data. Calling `flush()`
clears the entire selected store, including contracts unrelated to the test.

## Related Guides

- [Unit Testing](/smart-contracts/testing/unit-testing)
- [Return Values & Events](/smart-contracts/testing/return-values)
- [Multi-Contract Testing](/smart-contracts/testing/multi-contract)
- [Measuring Chi Costs](/smart-contracts/testing/chi-costs)
