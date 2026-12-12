# Deploying and Interacting with a Contract

Use a [standard localnet](/node/malachite-localnet#start-four-validators)
and the [Python SDK environment](./dev-environment#recommended-workspace).
This example deploys a contract that records one million units for its
deployer. The units belong to the example contract and are separate from XIAN.

## Connect to localnet

From the workspace root, use the URL from localnet status and the
`founder_key_file` from initialization. The defaults below assume the
`malachite-dev` home. Use this funded development key only on this local chain.

```bash
export XIAN_NODE_URL=http://127.0.0.1:37000
export XIAN_KEY_FILE="$PWD/malachite-dev/founder.key"
curl --fail "$XIAN_NODE_URL/ready"
```

## Deploy a contract

Save this as `deploy.py` in the workspace root. Choose an unused name on
each run. User deployments require the `con_` prefix, at most 64 characters
in total, and only lowercase ASCII letters, digits and underscores.

```python
import os
from pathlib import Path

from xian_py import Wallet, Xian

wallet = Wallet(private_key=Path(os.environ["XIAN_KEY_FILE"]).read_text().strip())
name = "con_example"

source = """
balances = Hash(default_value=0)

@construct
def seed():
    balances[ctx.caller] = 1_000_000

@export
def balance_of(address: str) -> decimal:
    return balances[address]
"""

with Xian(os.environ["XIAN_NODE_URL"], wallet=wallet) as client:
    result = client.deploy_contract(
        name=name, source=source, mode="checktx", wait_for_tx=True
    )
    print(result.tx_hash)
    if result.receipt is None or not result.receipt.success:
        raise RuntimeError(result.receipt)

    balance = client.get_state(name, "balances", wallet.public_key)
    assert balance == 1_000_000
    print(balance)
```

```bash
uv run --project xian-py --no-sync python deploy.py
```

Expect a transaction hash and a balance of `1000000`. If the result is
uncertain, [look up the original transaction](/tools/xian-py#recovering-uncertain-submissions)
before signing another deployment. A successful admission alone does not
confirm execution.

## What the node checks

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

In the Xian IDE, the name in **Deploy Contract** starts with the draft's
filename stem. Edit that field to choose a valid on-chain name while keeping
the draft's filename. Run **Check Contract** to review compiler diagnostics
before submitting the deployment through your wallet.

## Inspect the deployment

Read the normalized source with `client.get_contract_source(name)` inside
the client context. With the [dashboard](/api/rest) running, open
`/api/contract/con_example` or `/api/tx/<hash>`. To preview a call before
signing, see [simulation](/api/dry-runs#sdk-example).
