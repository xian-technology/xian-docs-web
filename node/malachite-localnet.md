# Malachite Localnet

Use `xian network localnet` to run a fresh Xian chain on Malachite. Each
validator runs a Rust consensus node with its own Xian application process.
The stack stores genesis, separate networking and validator keys, chain data,
and logs in the localnet home. Initialize a separate home and obtain new keys
for each fresh network. Protect each validator key and its signing state as a
unit. Use a single live signer per validator.

## Prepare the Workspace

Use a POSIX host with Python 3.14, `uv`, and Rust 1.98 or newer. Place
matching `xian-cli`, `xian-stack`, and `xian-abci` source checkouts in the same
workspace alongside `xian-configs`, `xian-contracting`, and `xian-py`. The
localnet runs native processes.

Follow [the workspace setup](/getting-started/dev-environment#recommended-workspace) to clone the repositories. From the workspace root, install the CLI dependencies and build the node.

```bash
uv sync --project xian-cli --frozen
cargo build --locked --release --manifest-path xian-abci/malachite-node/Cargo.toml
```

## Choose a genesis profile

Choose the profile at `init`. Each example below assumes a separate home and
available ports. Stop a running localnet before reusing its ports. To run
several at once, give each a distinct `--chain-id` and `--port-offset`.

| `--genesis-profile` | Account authorization | Validator signatures | Private XIAN |
| --- | --- | --- | --- |
| `standard` (default) | Ed25519 | Ed25519 | Disabled |
| [`strict`](#start-with-strict-account-authorization) | Ed25519 and ML-DSA-65 | ML-DSA-65 | Disabled |
| [`matrict`](#start-with-the-experimental-private-pool) | Ed25519 and ML-DSA-65 | ML-DSA-65 | Enabled for testing |

`standard` uses loopback Noise and plaintext transaction relay for local
development. Both hybrid profiles require paid metering and include separate
ML-DSA-65 transport keys and a public peer roster. Their `founder_account_file`
contains the funded account's private credentials. Keep this file private and
use test funds only.

### Founder allocation

Both local bundles list the initial XIAN balances. A preset build funds the
listed accounts. When you create a fresh localnet, the builder moves the
allocation marked by `local_founder_account` to the supplied founder and
preserves the other balances and total supply. The founder cannot also be
another listed recipient.

### Customize validators in the Python builder

When calling `build_local_network_genesis` with the standard local bundle,
set each validator's `power` and optional `reward_key` in the `validators`
list. Use `validator_constructor_overrides={"power_mode": "requested"}`
for unequal powers. The default equal-power mode rejects conflicting inputs.

Rewards default to the validator account. A different reward destination
changes the genesis application hash. In strict mode, include its public
account record. Distribute the same generated genesis file to every node.

### Set fees at initialization

The initializer reads `XIAN_TX_FEE_MODE`, `XIAN_MAX_TX_CHI` and
`XIAN_MAX_BLOCK_CHI` when it builds genesis. Defaults are `paid_metered`,
200,000 and 3,000,000. For example, to test metering without charging XIAN
on a separate standard chain, run the following command.

```bash
XIAN_TX_FEE_MODE=free_metered \
  uv run --project xian-cli xian network localnet init \
  --home ./free-dev --chain-id test-free-1 --nodes 1
```

Start that home with `uv run --project xian-cli xian network localnet start --home ./free-dev` and
check [`/get/__fee_policy`](/api/#current-state-queries). Environment
variables have no effect on a running chain's fees. See [governance](/node/protocol-governance#fee-and-execution-settings)
to change the committed policy.

## Start Four Validators

Run these commands from the workspace root. Initialization prepares the Xian
application environment and creates the network with chain ID
`xian-malachite-local-1`.

```bash
uv run --project xian-cli xian network localnet init --home ./malachite-dev
uv run --project xian-cli xian network localnet start --home ./malachite-dev
uv run --project xian-cli xian network localnet status --home ./malachite-dev
```

In `network.json`, each validator needs a unique peer ID. Every RPC, P2P
and mempool listener needs its own port across the entire localnet.
Startup checks each validator's chain and peer ID in `/status`. The validator
must report a positive integer block height and finish catching up. Both
`/status` and `/ready` must respond without an RPC error. The height in
`/ready` must be at least as high as the one just reported by `/status`.
If startup times out, check the supervisor and validator logs.

The default RPC ports
are `37000`, `37003`, `37006`, and `37009`, all bound to `127.0.0.1`. If those
ports are in use, pass `--port-offset` during `init`. Pass `--nodes 1` for
a single-validator development chain.

To run [IntentKit v4](/tools/xian-intentkit) alongside the validators, add
`--intentkit` to the start command. This requires a compatible Compose provider and the
`xian-intentkit` sibling checkout. The normal status and stop commands
include the optional services automatically.

```bash
export XIAN_NODE_URL=http://127.0.0.1:37000
curl --fail "$XIAN_NODE_URL/status"
curl --fail "$XIAN_NODE_URL/ready"
```

Use the RPC URL with [Xian CLI client commands](/tools/xian-cli#query-and-submit)
to query the chain and submit transactions. The `init` report includes
`founder_key_file`, the path to the funded development account's private key.
Keep the key and the localnet home out of version control. With the standard
profile you can [deploy and read back a contract](/getting-started/deploying)
using that key.

## Open the Dashboard

Start the dashboard against the same RPC URL shown in localnet status.

```bash
uv run --project xian-abci --locked xian-dashboard --rpc-url "$XIAN_NODE_URL"
```

Open `http://127.0.0.1:8080` for live blocks, validators, and the explorer.
The header reports node readiness. **Live blocks** indicates a connected
event feed. The dashboard also polls the node so it can update when the
feed disconnects.

Compare the last prevote and precommit with the **Sample height** in
**Malachite Signing**. The live block height can advance between samples.
These are local observations since process start. A signature alone does
not establish delivery. See [signing alerts](/node/managing#signing-alerts)
for the warning thresholds. A replica follows blocks without signing.

**Execution Health** shows the entire mempool. Enable
[performance capture](/node/performance) for finalize, commit and native
batch timings. The batch averages measure calls, which can include several
transactions.

Block details show the parent block, the previous application root, and the
root after execution. Indexed event and address history require BDS on the
selected node. Configure `[bds].rpc_url` to use that node's Malachite RPC.

For Linux deployment, set `xian_malachite_dashboard: true` for the node in
the deployment inventory. The optional dashboard starts from the same signed
image and listens on the host's loopback interface.

## Start With Strict Account Authorization

Use this profile to test [strict accounts](/concepts/account-security),
authenticated peers and validator signatures.

```bash
uv run --project xian-cli xian network localnet init \
  --home ./strict-dev --genesis-profile strict
uv run --project xian-cli xian network localnet start --home ./strict-dev
uv run --project xian-cli xian network localnet status --home ./strict-dev
```

Check that `genesis_profile` is `strict` and `ready` is
`true`. Set `XIAN_NODE_URL` to a reported `rpc_url` and
[check the committed account policy](/concepts/post-quantum-security#check-your-network).

Stop this network with `uv run --project xian-cli xian network localnet stop --home ./strict-dev`.

## Start With the Experimental Private Pool

Use `matrict` to test deposits, payments, withdrawals and wallet recovery
on an isolated chain.

```bash
uv run --project xian-cli xian network localnet init \
  --home ./private-dev --genesis-profile matrict
uv run --project xian-cli xian network localnet start --home ./private-dev
uv run --project xian-cli xian network localnet status --home ./private-dev
```

Check `genesis_profile` and `ready`, then read [`/matrict/status`](/api/#native-xian-private-pool-queries)
on the reported RPC. Confirm the chain and pool IDs before setting up a
[private wallet](/concepts/private-xian). Stop the network with
`uv run --project xian-cli xian network localnet stop --home ./private-dev`.

### Private payment verifier

Unix nodes use one additional verifier process on demand by default.
For a localnet sharing a CPU, set `XIAN_MATRICT_VERIFY_PROCESSES=1`
in the environment before starting the network to run serially.
Unset it or set it to `2` to restore parallel verification.

For the Linux deployment role, set `xian_malachite_parallel_verification: false`
in the host inventory and redeploy to render the new environment.
See [Private Payment Verification](/node/performance#private-payment-verification)
for guidance on comparing the settings.

## Check Readiness

`/health` reports whether the RPC responds. `/ready` checks for a recent
committed block and agreement between the application and Rust checkpoints.
It returns HTTP 503 during catch-up or while a checkpoint is being published.
Use `/status` to inspect the chain ID and latest committed height. Use the
[committed history feed](/api/#malachite-committed-history) to resume block and
receipt processing after a disconnect.

For native node configurations, set `metrics_addr` to a private socket address
to enable the separate OpenMetrics listener. Scrape `/metrics` on that address.

## Synchronize Validator Host Clocks

Malachite uses the operating system's UTC clock for live proposals. Linux
containers share the host clock. A validator whose clock runs ahead can
propose a timestamp that other validators reject. The live future allowance
is five seconds. When the certified parent is already beyond that allowance,
the next proposal may advance its time by one nanosecond. Historical replay
checks the order of the committed timestamps independently of the host clock.

On Linux validator hosts, run Chrony with the infrastructure's trusted time
sources. The Ansible deployment checks `chronyc tracking` and requires an
estimated host clock error at or below 250 milliseconds for validator deploy,
upgrade, restart and status. Set `xian_malachite_manage_chrony: true` to install and
enable it on supported Debian or Ubuntu hosts. Monitor the host continuously
with `chronyc tracking` and `chronyc sources -v`. Validator Quadlets repeat the
check before every container start. Docker can restart a
container independently of the Ansible check. [Chrony tracking reference](https://chrony-project.org/doc/latest/chronyc.html#tracking)

## Read Logs and Stop

Validator indices start at zero. The CLI reads them from `network.json` in
the localnet home. If it reports invalid metadata, check that the indices
match the node order, each peer has an ID, and all three ports per node
are integers between 1024 and 65535.

Inspect the recent logs for one validator,
then stop all processes in the localnet.

```bash
uv run --project xian-cli xian network localnet logs --home ./malachite-dev --node 0
uv run --project xian-cli xian network localnet stop --home ./malachite-dev
```

To resume the same chain, repeat `start` with the same home. If the checkouts
are in separate locations, use `--stack-dir`, `--abci-dir`, or `--configs-dir`
on the relevant commands. `start` also accepts `--node-bin` and `--app-bin`
for alternate executable locations.

If `start` fails, read `supervisor.log` in the home, then `app.log` and `node.log`
in the folder of the node, such as `node-0`.

A new release can change the execution rules that a chain fixes at genesis. An older
local chain then no longer starts, and `app.log` ends with `components this build does
not implement`. Local chains are not migrated. Initialize a new home, or go back to
the release that created the old one.
