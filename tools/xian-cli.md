# xian-cli

`xian-cli` is the operator-facing control plane for Xian networks and local
nodes. It also provides JSON-oriented wallet, query, simulation, and
transaction commands.

## Install

For wallet, query and transaction commands, install the released CLI. It
needs Python 3.14.

```bash
uv tool install xian-tech-cli
xian --version
```

For localnets and node preparation, use the sibling source checkouts described in
[Development environment](/getting-started/dev-environment). From the workspace root:

```bash
cd xian-cli
uv sync --frozen
uv run --no-sync xian --help
```

Activate the environment with `source .venv/bin/activate` or prefix each
`xian` command with `uv run --no-sync`. Build the [native binary](/node/malachite-localnet#prepare-the-workspace) before starting a node.

Runtime-heavy commands require `xian-stack` and `xian-configs`, either as
sibling checkouts or through explicit directory flags.

## Command Groups

| Group | Purpose |
| --- | --- |
| `xian network localnet` | initialize, start, inspect, and stop a fresh [localnet](/node/malachite-localnet) |
| `xian network package-operator-bundle` | distribute a network manifest and its pinned genesis |
| `xian doctor` | check workspace directories and application imports |
| `xian keys validator` | generate a local validator seed or prove [ML-DSA-65 enrollment](/node/validators) |
| `xian node malachite prepare` | prepare a private validator or replica home for [native deployment](/node/#fresh-malachite-network) |
| `xian node status`, `health`, `peers` | check [live readiness, signing and connections](/node/managing#live-checks) |
| `xian node storage`, `inspect`, `prune` | measure growth, inspect a stopped store or [prune a replica](/node/pruning) |
| `xian snapshot witness`, `export`, `publish` | produce [certified replica snapshots](/node/recovery-plans#publish-and-rehearse-a-snapshot) |
| `xian snapshot verify`, `restore`, `xian recovery validate` | rehearse or install an authenticated checkpoint |
| `xian contract` | build offline artifacts and validate hash-pinned bundles |
| `xian client` | wallet, query, call, simulation, and transaction automation |

For a network deployment, use the manifest and genesis its operators agreed on.

## Create a Local Node

```bash
xian network localnet init --home ./xian-dev --nodes 1
xian network localnet start --home ./xian-dev
xian network localnet status --home ./xian-dev
```

Follow [Localnet](/node/malachite-localnet) to build the node, use its generated
development account, or select a strict genesis profile.

## Package an Operator Bundle

This example packages the `local` manifest from the sibling workspace root.

```bash
xian network package-operator-bundle local --archive
```

The CLI looks for `networks/local/manifest.json` in the workspace, then in
`xian-configs`. Select a specific file with `--network-manifest`. A bundle
genesis requires a pinned genesis time. For a source genesis the CLI copies
the exact bytes, checks the chain ID and verifies any supplied SHA-256.
If the manifest declares an `execution_schedule`, its minimum lead time and
cancellation cutoff must match the source or rendered genesis. A mismatch
stops packaging. Inside the bundle, `source_genesis` in
`operator-bundle.json` points to `./genesis.json` so recipients do not need
the original path or signed URL.

If the manifest pins a privacy artifact catalog, give it a separate path
relative to the manifest. The CLI verifies the pin and checks that the path
does not collide with `manifest.json` or `genesis.json` before replacing any
files, including with `--force`. Keep the generated files directly inside the
bundle without symbolic or hard links. If an earlier bundle contains linked
files, select a fresh directory with `--output`.

The archive contains public operator inputs. Confirm the genesis digest
through an independent channel before [preparing a home](/node/#fresh-malachite-network).
Generate each node's private keys on the host that will use them.

## Query and Submit

```bash
export XIAN_NODE_URL=http://127.0.0.1:37000

xian client wallet generate --private-key-out ./wallet.key
xian client query balance alice
xian client query block --height 1
xian client call currency balance_of --kwargs-json '{"address":"alice"}'
xian client simulate currency balance_of --kwargs-json '{"address":"alice"}'
```

Here `alice` is a sample storage key, so `query balance` answers 0 and adds a
hint that it is no address. Use a funded address to see a nonzero balance.
`simulate` ends with exit code 1 when the call fails; the JSON says why. For a transfer simulation, use the [Python SDK](/api/dry-runs#sdk-example)
to specify a funded sender.

Use `xian client query block --block-hash <hash>` against a BDS-enabled node.
The height lookup reads from the node's retained block history.

Submit a contract from a file. The CLI derives `con_counter` from the filename
`con_counter.s.py`. Use `--name` to override it. Submission preserves the
original UTF-8 bytes, including CRLF line endings, from both files and stdin.
Use the same bytes for offline compilation and submission.

```bash
xian client tx submit-source ./contracts/con_counter.s.py \
  --private-key-env XIAN_PRIVATE_KEY \
  --mode commit
```

`client tx transfer` checks that the amount is positive before signing,
including when you supply an explicit chi limit. It accepts an account address (64 lowercase hex characters) or
the name of a deployed contract. It refuses any other recipient before sending,
since tokens sent to a mistyped name are lost.

Pass `--nonce` to set the transaction nonce explicitly with `client tx transfer`,
`client tx send`, or `client tx submit-source`. Nonces and chi limits must be
nonnegative. Give each JSON field a single value. Both `--kwargs-json`
and `--args-json` reject repeated keys, including in nested objects.

Use a positive finite `--timeout-seconds` for transactions and wallet
upgrades. Transaction polling accepts a finite `--poll-interval-seconds`
of zero or more.

`xian contract build-artifacts` builds an offline V2 artifact for inspection and CI. It calls the
Rust compiler core directly, so its artifact is byte-identical to the one the
IDE's WebAssembly compiler builds. The offline build preserves the UTF-8
file's original line endings, including CRLF. Keep those bytes unchanged
when verifying the artifact. The node does not accept those artifacts as
the executable deployment payload.

Prefer environment variables or protected key files over command-line private
keys, which can leak through shell history and process listings.

## Operator Notes

- Use localnet status or the prepared deployment inventory for RPC addresses.
- Verify chain ID and readiness before sending a transaction.
- Product repositories own product bootstrap scripts. The CLI validates their
  contract bundles.
- Use [certified recovery](/node/recovery-plans) to prepare a replacement
  verifier-only replica or recover a validator.

## Related Pages

- [Installation and Setup](/node/installation)
- [Configuration](/node/configuration)
- [Node Profiles](/node/profiles)
- [Source repository](https://github.com/xian-technology/xian-cli)
