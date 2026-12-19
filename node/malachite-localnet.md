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

## Start Four Validators

Run these commands from the workspace root. Initialization prepares the Xian
application environment and creates the network with chain ID
`xian-malachite-local-1`.

```bash
uv run --project xian-cli xian network localnet init --home ./malachite-dev
uv run --project xian-cli xian network localnet start --home ./malachite-dev
uv run --project xian-cli xian network localnet status --home ./malachite-dev
```

Startup waits for each validator's `/ready` check. The default RPC ports
are `37000`, `37003`, `37006`, and `37009`, all bound to `127.0.0.1`. If those
ports are in use, pass `--port-offset` during `init`. Pass `--nodes 1` for
a single-validator development chain.

To run [IntentKit v4](/tools/xian-intentkit) alongside the validators, add
`--intentkit` to the start command. This requires Docker Compose and the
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
Block details show the parent block, the previous application root, and the
root after execution. Indexed event and address history require BDS on the
selected node. Configure `[bds].rpc_url` to use that node's Malachite RPC.

For Linux deployment, set `xian_malachite_dashboard: true` for the node in
the deployment inventory. The optional dashboard starts from the same signed
image and listens on the host's loopback interface.

## Start With Strict Account Authorization

Select `strict` for a fresh test chain with paid metering, version-2 accounts,
and ML-DSA-65 validator keys. Spending requires both the account's Ed25519
and ML-DSA-65 signatures. The private pool is disabled in this profile.
Fresh `strict` and `matrict` homes include separate ML-DSA-65 transport keys
and a public peer roster. The default `standard` profile uses Ed25519 validators and Ed25519
accounts with development-only loopback Noise and plaintext relay.

```bash
uv run --project xian-cli xian network localnet init \
  --home ./strict-dev --genesis-profile strict
uv run --project xian-cli xian network localnet start --home ./strict-dev
uv run --project xian-cli xian network localnet status --home ./strict-dev
```

The initialization report gives the path to `founder_account_file`, the
funded development account's private account material. Keep it private and use
test funds only. Check that `genesis_profile` is `strict` and `ready` is
`true`. Set `XIAN_NODE_URL` to a reported `rpc_url` and
[check the committed account policy](/concepts/post-quantum-security#check-your-network).
If another localnet is running, choose an unused `--port-offset` and a
distinct `--chain-id` at initialization.

Stop this network with `uv run --project xian-cli xian network localnet stop --home ./strict-dev`.

## Start With the Experimental Private Pool

Select the MatRiCT profile when creating an isolated test chain. Its genesis
commits the private pool, the strict account policy, and ML-DSA-65 validator
keys. The `strict` and `standard` profiles leave the pool disabled.

```bash
uv run --project xian-cli xian network localnet init \
  --home ./private-dev --genesis-profile matrict
uv run --project xian-cli xian network localnet start --home ./private-dev
```

The initialization report gives the path to `founder_account_file`, the
funded development account's private account material. Keep it private and use
test funds only. [Private XIAN payments](/concepts/private-xian)

On Unix validators with spare CPU, set `XIAN_MATRICT_VERIFY_PROCESSES=2`
in the application environment before starting the node to overlap verification
of adjacent private payments. The application and one isolated helper run
the same native verifier. The application still resolves the current notes,
checks the inputs and applies spends, fees and writes in order. A missing
helper or an unusable result falls back to local verification.

Leave the variable unset or set it to `1` for serial verification. Only
`2` enables the helper. Compare block publication times under sustained
load before enabling it across validators that share a host. This local
setting leaves consensus rules, fees and block capacity unchanged.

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
restart, and status. Set `xian_malachite_manage_chrony: true` to install and
enable it on supported Debian or Ubuntu hosts. Monitor the host continuously
with `chronyc tracking` and `chronyc sources -v`. Docker can restart a
container independently of the Ansible check. [Chrony tracking reference](https://chrony-project.org/doc/latest/chronyc.html#tracking)

## Read Logs and Stop

Validator indices start at zero. Inspect the recent logs for one validator,
then stop all processes in the localnet.

```bash
uv run --project xian-cli xian network localnet logs --home ./malachite-dev --node 0
uv run --project xian-cli xian network localnet stop --home ./malachite-dev
```

To resume the same chain, repeat `start` with the same home. If the checkouts
are in separate locations, use `--stack-dir`, `--abci-dir`, or `--configs-dir`
on the relevant commands. `start` also accepts `--node-bin` and `--app-bin`
for alternate executable locations.
