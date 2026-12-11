# Local DEX Bootstrap

The base Xian contract bundles do not deploy the DEX automatically. Local DEX
support is an explicit post-start bootstrap step so local automation, the DEX
web app, and event-trigger tests can rely on known contract names without
turning every network into a DEX network by default.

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

Start a [localnet](/node/malachite-localnet) with the standard genesis
profile and use the RPC URL and `founder_key_file` reported by initialization.
The DEX repository owns the bootstrap script and bundle.

```bash
cd xian-dex
uv run python scripts/bootstrap_dex.py --recipe local-demo \
  --rpc-url "$XIAN_NODE_URL" --deployer-key-file "$FOUNDER_KEY_FILE"
```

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

Control local demo amounts:

```bash
LOCALNET_DEX_DEMO_TOKEN_SUPPLY=1000000 \
LOCALNET_DEX_LIQUIDITY_CURRENCY_AMOUNT=10000 \
LOCALNET_DEX_LIQUIDITY_DEMO_TOKEN_AMOUNT=10000 \
LOCALNET_DEX_TEST_SWAP_AMOUNT=10 \
uv run python scripts/bootstrap_dex.py --recipe local-demo
```

The bootstrap parses these numeric values as exact decimal contract values. Use
plain decimal strings such as `0.1` or `2500.75` when overriding them.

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

The bootstrap provides the local contracts and a demo liquid pair. It does not
replace production deployment policy, and it does not make AI agents
deterministic trade executors by itself.

DEX transactions emitted by the bootstrap use Xian VM datetime deadline
payloads, so the same local setup is suitable for testing MCP DEX helper flows
against the supported VM runtime.

After bootstrapping, follow [DEX automation setup](/tools/xian-dex-automation#local-setup).
Review the rule output before enabling `wallet.execute`.
