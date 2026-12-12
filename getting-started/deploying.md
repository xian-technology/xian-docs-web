# Deploying and Interacting with a Contract

The simplest path is:

1. test locally with `xian-contracting`
2. deploy reviewed source with an SDK
3. inspect state and transaction results through the node APIs

## Deploy A Contract

```python
from xian_py import Wallet, Xian

wallet = Wallet(private_key="YOUR_PRIVATE_KEY")
client = Xian("http://127.0.0.1:26657", wallet=wallet)

source = """
balances = Hash(default_value=0)

@construct
def seed():
    balances[ctx.caller] = 1_000_000

@export
def balance_of(address: str) -> decimal:
    return balances[address]
"""

result = client.deploy_contract(
    name="con_example",
    source=source,
    mode="checktx",
    wait_for_tx=True,
)
assert result.receipt is not None and result.receipt.success
```

Without an explicit `chi`, the SDK simulates the deployment and supplies the
simulated chi plus a fixed 2-chi margin (see
[Estimate Before Submission](/concepts/chi#estimate-before-submission)). An
explicit budget must stay within the chain's
per-transaction cap (`max_tx_chi`, 200,000 chi by default); see
[Chain Chi Caps](/concepts/chi#chain-chi-caps).

`deploy_contract` submits cleartext source. Validators lint and compile that
source, then store the canonical source and VM IR. Prebuilt artifacts are useful
for offline inspection, but they are not accepted as deployment payloads.
Submitted source is limited to 128 KiB and must also stay within the compiler's
deterministic syntax-node, nesting, and token bounds described in the
[linter reference](/tools/linter#response-shape).

Contract names must start with a lowercase ASCII letter and then use only
lowercase ASCII letters, digits, and underscores. User-submitted contracts
must use the `con_` prefix, so names like `con_example_token` are valid
while names like `con-example`, `con.example`, or `1con_bad` are rejected.

In the Xian IDE, the name in **Deploy Contract** starts with the draft's
filename stem. Edit that field to choose a valid on-chain name while keeping
the draft's filename. Run **Check Contract** to review compiler diagnostics
before submitting the deployment through your wallet.

## Simulate Before You Send

```python
preview = client.simulate(
    contract="currency",
    function="transfer",
    kwargs={"amount": 100, "to": "bob"},
)
```

## Read Back State

```python
balance = client.get_state("currency", "balances", wallet.public_key)
source = client.get_contract_source("con_example")
```

## Inspect Through the Dashboard

If the dashboard service is running, you can also use:

- `/api/status`
- `/api/tx/<hash>`
- `/api/contract/<name>`
- `/api/abci_query/...`
