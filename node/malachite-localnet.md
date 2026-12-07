# Malachite Localnet

Use `xian network localnet` to run a fresh Xian chain on Malachite. Each
validator runs a Rust consensus node with its own Xian application process.
The stack stores genesis, Ed25519 validator keys, chain data, and logs in the
localnet home. Use separate homes for separate chains.

Remote deployment, manifest-backed joins, and full-store snapshot tools in
the node operations guide apply to the CometBFT stack. Malachite localnet
validator-set changes use on-chain governance. Automatic downtime penalties
and equivocation evidence processing are features of the CometBFT stack.

## Prepare the Workspace

Use a POSIX host with Python 3.14, `uv`, and a stable Rust toolchain. Place
matching `xian-cli`, `xian-stack`, and `xian-abci` source checkouts in the same
workspace alongside `xian-configs`, `xian-contracting`, and `xian-py`. The
localnet runs native processes.

From the workspace root, install the CLI dependencies and build the node.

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

Startup waits for the validators to report progress. The default RPC ports
are `37000`, `37003`, `37006`, and `37009`, all bound to `127.0.0.1`. If those
ports are in use, pass `--port-offset` during `init`. Pass `--nodes 1` for
a single-validator development chain.

```bash
export XIAN_NODE_URL=http://127.0.0.1:37000
curl --fail "$XIAN_NODE_URL/status"
```

Use the RPC URL with [Xian CLI client commands](/tools/xian-cli#query-and-submit)
to query the chain and submit transactions. The `init` report includes
`founder_key_file`, the path to the funded development account's private key.
Keep the key and the localnet home out of version control.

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
