# Local DEX Bootstrap

A localnet starts with the DEX contracts already deployed and owned by its
founder. The bootstrap deploys them on networks that lack them. Its `local-demo`
recipe adds a funded trading pair for the [SnakX interface](/products/dex)
and local integration tests.

## What It Deploys

The DEX bootstrap deploys these canonical contracts when they are missing:

- `con_pairs`: pair factory, pair state, reserves, and LP mint/burn routing
- `con_dex`: router for liquidity and swaps
- `con_dex_helper`: optional helper for single-pair buy/sell flows

For local development it can also deploy:

- `con_dex_demo_token`: demo XDT token
- `con_dex_demo_lp`: LP token for the local XIAN/XDT pair
- a seeded `currency` / `con_dex_demo_token` pool

The bootstrap is idempotent. Rerunning it skips contracts that already exist and
skips the demo pool when it already has reserves. Both the `xian-dex`
bootstrap script and the stack-local helper read the pinned repo-owned bundle
from `xian-dex/contract-bundle.json` by default.

```mermaid
flowchart TD
  Bundle["xian-dex DEX bundle"]
  Node["Running localnet or replica"]
  Bootstrap["xian-dex bootstrap"]
  Check["Check existing contracts and pool reserves"]
  Contracts["Deploy con_pairs, con_dex, and optional helper"]
  Demo["Optional demo token, LP token, and XIAN/XDT pool"]
  Event["Optional test Swap event"]
  Consumers["DEX UI and event automation"]

  Bundle --> Bootstrap
  Node --> Bootstrap
  Bootstrap --> Check
  Check --> Contracts
  Contracts --> Demo
  Demo --> Event
  Event --> Consumers
```

## Deploy to a Localnet

Use a standard [localnet](/node/malachite-localnet). Run these commands
from the workspace root with `xian-stack` and `xian-dex` as siblings.
If you already have a running localnet, skip initialization and use the
`founder_key_file` and RPC URL for that home.

```bash
make -C xian-stack localnet-build
make -C xian-stack localnet-init
make -C xian-stack localnet-up
make -C xian-stack localnet-status
```

The default home is `xian-stack/.malachite-localnet`. Its `network.json`
contains the first validator's port in `nodes[0].rpc_port`. The disposable
development seed lives in `founder.key` beside that file.

```bash
export XIAN_NODE_URL=http://127.0.0.1:37000
export XIAN_DEX_DEPLOYER_KEY_FILE="$PWD/xian-stack/.malachite-localnet/founder.key"
cd xian-dex
uv run python scripts/bootstrap_dex.py --recipe local-demo
```

Adjust the URL and absolute key path before running the commands if you
used a different home or port offset. Check `ok`, `chain_id` and `pair` in
the JSON output. Verify the [pool with an SDK](/products/dex#reading-dex-state-from-sdks).

Use `--recipe core` to deploy only the core DEX contracts. Use a protected
key file or the deployment key environment variable.

## Useful Options

Top up an existing demo pool:

```bash
uv run python scripts/bootstrap_dex.py --recipe local-demo --top-up-liquidity
```

Emit one small swap event after deployment:

```bash
uv run python scripts/bootstrap_dex.py --recipe local-demo --emit-test-swap
```

Set the local demo amounts with the options of the script in `xian-stack`,
which `bootstrap_dex.py` runs with the defaults shown here:

```bash
uv run --project ../xian-stack python ../xian-stack/scripts/localnet-dex-bootstrap.py \
  --rpc-url "$XIAN_NODE_URL" --emit-test-swap \
  --demo-token-supply 1000000 \
  --liquidity-currency-amount 10000 \
  --liquidity-demo-token-amount 10000 \
  --test-swap-amount 10
```

The amounts are exact decimal contract values. Use plain decimal strings such as
`0.1` or `2500.75`.

Every bootstrap deployment and call supplies xian-py's simulated chi plus its
2-chi margin. There is no fixed-budget mode: a paid transaction pays half of
the chi it supplies but leaves unused, so a bundle's `default_chi` ceiling
would cost the deployer tens of thousands of chi per deployment. The JSON
summary reports both `chi_estimated` and `chi_supplied` for submitted
transactions.

Use a different hash-pinned DEX bundle:

```bash
XIAN_DEX_BUNDLE=../xian-dex/contract-bundle.json uv run python scripts/bootstrap_dex.py --recipe local-demo
```

For development only, override the raw DEX contract source directory:

```bash
XIAN_DEX_CONTRACTS_DIR=../xian-dex/src uv run python scripts/bootstrap_dex.py --recipe local-demo
```

## Automation Prerequisites

DEX event automation needs more than the contract code:

- `con_pairs` and `con_dex` must exist at the canonical names expected by the
  DEX web app and Xian tooling.
- At least one pair must exist and have liquidity.
- Event-driven workflows should run against a node with indexed/event read
  surfaces enabled when the workflow needs historical confirmation.

After bootstrapping, follow [DEX automation setup](/tools/xian-dex-automation#local-setup).
Review the rule output before enabling `wallet.execute`.
