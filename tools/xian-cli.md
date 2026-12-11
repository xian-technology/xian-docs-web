# xian-cli

`xian-cli` is the operator-facing control plane for Xian networks and local
nodes. It also provides JSON-oriented wallet, query, simulation, and
transaction commands.

## Install

For the CLI, use the sibling source checkouts described in
[Development environment](/getting-started/dev-environment). From the workspace root:

```bash
cd xian-cli
uv sync --frozen
uv run --no-sync xian --help
```

Run the commands below in that environment.

Runtime-heavy commands require `xian-stack` and `xian-configs`, either as
sibling checkouts or through explicit directory flags.

## Command Groups

| Group | Purpose |
| --- | --- |
| `xian setup node` | guided local network creation or manifest-backed join |
| `xian network template` | list and inspect network templates |
| `xian network create` | create a local/operator-managed manifest and profile |
| `xian network join` | create a node profile from a manifest |
| `xian network localnet` | initialize, start, inspect, and stop a fresh [Malachite localnet](/node/malachite-localnet) |
| `xian node` | initialize, start, stop, inspect, and recover a node |
| `xian node malachite prepare` | prepare a private native validator or replica home for [Malachite deployment](/node/#fresh-malachite-network) |
| `xian doctor` | diagnose profiles, artifacts, services, and live endpoints |
| `xian snapshot` / `xian recovery` | export/restore verified full node stores or apply explicit recovery plans |
| `xian contract` | build offline artifacts and validate hash-pinned bundles |
| `xian client` | wallet, query, call, simulation, and transaction automation |

The checked-in `testnet` and draft `mainnet` manifests are configuration and
rehearsal assets. The current codebase has no active public testnet or mainnet.

## Create a Local Node

```bash
xian network create local-dev \
  --chain-id xian-local-1 \
  --template single-node-dev \
  --generate-validator-key \
  --init-node

xian node start local-dev
xian node health local-dev
xian node endpoints local-dev
```

The canonical `single-node-dev` template enables BDS/Postgres, GraphQL and the
GraphiQL browser UI, the dashboard, Prometheus, and Grafana. The generated
profile keeps host-facing endpoints on loopback unless public exposure is
explicitly requested.

Use `xian setup node` for an interactive flow. Add `--plan` or `--dry-run` to
review supported setup and recovery operations before writing files.

### Create a strict local network

For generated local genesis, add `--validator-key-type ml_dsa_65` to
`xian network create`. Bind each named initial signer with
`--validator-account NAME=ADDRESS`, supply `--founder-private-key-file`
separately, and pass `--account-registry PATH`. The registry JSON contains
two public fields. Set `policy` to `{"version": 2, "transition_chi": 1000}`
to charge 1,000 chi per transition, or choose another positive cost.
Populate `records` with the initial active and recovery public descriptors,
keyed by the 64-hex addresses for funded accounts, the founder, validators
and reward recipients. Keep private keys and wallet backups outside the
registry. Verify the generated genesis digest before distributing the manifest.
[Account security](/concepts/account-security)

## Query and Submit

```bash
export XIAN_NODE_URL=http://127.0.0.1:26657

xian client wallet generate --private-key-out ./wallet.key
xian client query balance <address>
xian client call currency balance_of --kwargs-json '{"address":"<address>"}'
xian client simulate currency transfer \
  --kwargs-json '{"to":"bob","amount":1}'
```

Submit contract source:

```bash
xian client tx submit-source ./contracts/con_counter.s.py \
  --private-key-env XIAN_PRIVATE_KEY \
  --mode commit
```

Pass `--nonce` to set the transaction nonce explicitly with `client tx transfer`,
`client tx send`, or `client tx submit-source`.

`xian contract build-artifacts` builds an offline V2 artifact for inspection and CI. It calls the
Rust compiler core directly, so its artifact is byte-identical to the one the
IDE's WebAssembly compiler builds. The node does not accept those artifacts as
the executable deployment payload.

Prefer environment variables or protected key files over command-line private
keys, which can leak through shell history and process listings.

## Operator Notes

- Manifests and node profiles are explicit files; inspect them before starting
  a node.
- Use `xian node status`, `health`, and `endpoints` instead of scraping Docker
  output.
- `xian node health` and `xian doctor <name>` report validation of the node
  profile under `profile_config` and the installed CometBFT configuration
  under `cometbft_config`.
- Product repositories own product bootstrap scripts. The CLI validates their
  contract bundles but does not install every product automatically.
- Automation should consume JSON output rather than human status text.
- Peer-to-peer application state sync is disabled. Bootstrap through genesis
  replay or a verified full node-store snapshot. See
  [Snapshot Publication and Restore](/node/recovery-plans#publish-and-restore-a-signed-snapshot)
  for the export command, publisher trust and key-preserving restore flow.

## Related Pages

- [Installation and Setup](/node/installation)
- [Configuration](/node/configuration)
- [Node Profiles](/node/profiles)
- [Source repository](https://github.com/xian-technology/xian-cli)
