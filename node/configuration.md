# Configuration

A native deployment has one agreed genesis and a prepared home per node.
The genesis commits consensus and application policy. The home configures
that node's identity, listeners, peers, and local services.

## Genesis

Agree on the exact genesis file and SHA-256 before provisioning. Review its
chain ID, initial validator keys and power, signature suite, execution policy,
and contract bundles. Each participant uses the same bytes. Use fresh keys
and a separate home when creating a fresh network.

For a Malachite genesis file, `xian network package-operator-bundle` checks
the chain ID and pins the exact bytes, including whitespace. It resolves
relative paths beside the manifest first, then in the workspace.
Use a fresh `--output` directory if an old bundle contains symbolic or hard
links. The CLI refuses to replace linked files even with `--force`.

`check-config` requires `abci_genesis.hash` to encode 32 bytes as hexadecimal
text. The application starts at height zero. When present, `abci_genesis.number`
must be zero.

`xian-configs` holds one manifest per network under `networks/`.
Validating the `mainnet` manifest renders genesis and checks each XIAN balance
and the total supply against `mainnet_allocations.json`. The allocation file
accepts XIAN only. The manifest requires strict account policy v2, custody records
for funded public keys outside the legacy enrollment list and deployed code for
funded contract names. Reconcile
every allocation and test spending under the intended policy. Keep signing
keys on the signer. Share only public identities and independently verify
the genesis digest and snapshot trust material.

When preparing a strict contract bundle, include a top-level
`account_registry`. Set `policy` to the approved
version 2 policy and map account handles to **public** hybrid records in
`records`. Include validator and reward accounts. The builder rejects
duplicate JSON keys and conflicting registry inputs. Keep signing keys
and recovery secrets out of the bundle.

For a cutover with enrollment open, set `enrollment_open` to `true` in
`policy`. The optional `legacy` field lists the unique old Ed25519 addresses
that may register new keys once. Run `launch_people.py` before
`cutover_allocations.py`. Roster preparation refuses allocations already
marked as paid. To revise the roster, start from the original shares and
repeat the cutover with those shares as `--base`. Preserve the notes in the
generated allocations so a previous payout can be recognized.

For the old-chain snapshot, save the successful block response immediately
after the export height. Snapshot generation and allocation both check for
a nonblank chain ID, a positive integer height and a 64-digit hexadecimal
block hash. If you have the export's SHA-256 digest from a trusted independent
source, pass `--sha256 "$EXPORT_SHA256"` to `old_chain_snapshot.py`. An
empty value or a mismatch stops the snapshot.

Generate the snapshot and cutover outputs in fresh directories. Keep
`snapshot.sha256.json` and `cutover.sha256.json` with their respective sets.
Compare the hashes with an independent run from the approved original inputs.
Local checksums can detect a mixed set but cannot establish who approved it.

In `xian-configs`, install a complete, reviewed cutover and verify the copy.

```bash
python scripts/sync-mainnet-allocations.py --cutover-dir "$CUTOVER_DIR"
python scripts/sync-mainnet-allocations.py --check --cutover-dir "$CUTOVER_DIR"
python scripts/validate-manifests.py
```

If `.xian-launch-write` remains, check for an active writer. After an
interruption, preserve that directory and the previous copies for inspection.
Regenerate the complete set from the original inputs in a new directory.

For a rehearsal, supply a JSON object keyed by lowercase 64-digit hexadecimal
account IDs. Include only public account records. Keep backups, signing keys
and other private fields out of this file. Keep integer settings as JSON
integers, since an equal-looking value such as `4096.0` has a different type.

Use fresh epoch-zero records and set the validators contract's
`genesis_consensus_keys` map to the founding operators' consensus keys.
Use a distinct ML-DSA-65 public key in lowercase hexadecimal for each operator.
Validation requires a public record or deployed contract
for the foundation owner, the nameservice manager and the DEX owner even if they
hold no XIAN.

Genesis deploys contracts as `sys`, an account nobody can sign for. Name the
account that manages a contract in its `constructor_args`. The builder refuses a
bundle in which `sys` would get a role or a balance.

Before choosing `transition_chi`, sign and measure upgrade, rotation
and recovery transactions with the intended wallets. Their budgets must
cover both the policy charge and the minimum for the signed wire size.
The strict localnet uses 4,096 chi. Recheck the largest transaction when
changing the fee policy or wire format.

## Rendered Home

[Prepare the node home](/node/#fresh-malachite-network) with the private
networking key, separate TLS key, trusted peer roster, genesis and its
SHA-256, peer multiaddresses, and validator
signer details where needed. Keep the node's `node.json`, genesis, keys, stores,
and application home together. Use the same binary as the deployment to check
the configuration before starting it.

```bash
xian-malachite --config "$NODE_HOME/node.json" check-config
```

`node.json` sets the Rust node's consensus and relay listeners, peers, RPC
socket address, application socket, and optional `metrics_addr`. The Xian
application reads its own `config/xian.toml` for local settings such as
simulation limits, logging, and the optional `[bds]` database connection.
Set `[bds].rpc_url` to a trusted native RPC that serves the required
[committed history](/api/#malachite-committed-history).
Write numbers and `true` or `false` without quotes. The application refuses to
start on a value of the wrong type and names the setting.

The optional `retention` object in `node.json` defaults to full history.
Review [pruning safeguards](/node/pruning) before changing it. The
[deployment profile](/node/profiles) also governs which services run on
the host. Pin the final configuration bytes after review.

Use the same node release across the validator set. The transaction relay
negotiates `XIANTX02` and rejects incompatible peers. Coordinate upgrades
across nodes. Configure both consensus and transaction relay peers so that
validators can [reconstruct compact proposals](/node/performance#transaction-relay-and-compact-proposals).
Transaction requests use the established relay connection and require no
additional listener.

## Remote Inventory

The container engine defaults to Docker Compose. Set
`xian_container_runtime: podman` for [rootless Quadlet](/node/installation#rootless-podman)
before host bootstrap.

The application runtime defaults to `integrated`. For a fresh
[Python-free validator](/node/installation#python-free-validator), set
`xian_malachite_runtime: native` and prepare its home with `--runtime native`.
The runtime selection is independent of the standard or MatRiCT genesis.
Explicit validator, RPC and archive roles require `--metrics`. Run indexing
and dashboards separately. Keep the integrated runtime for existing homes.

The native `xian-deploy` role checks the agreed chain ID, genesis digest, image
digest, signed release-manifest digest, and public node identity before it
starts the prepared home. Set the private peer interface for each host and
pin the exact release signing identity and issuer, the TUF bootstrap root and
its independently confirmed digest, the prepared `config_sha256` and the
local `peer_tls_pin`. The `peer_tls` object in `node.json` holds the
transport key path and remote peer roster. After a roster change, compare
the pin from `check-config` and the SHA-256 of the exact `node.json` bytes
with the approved inventory. The preparation command reports both values.

When signing locally, keep the journal inside the prepared home so it
survives container replacement. The default is `validator.key.signing.redb`.
The deployment role rejects symlinks and `..` path components.

See [deployment variables](https://github.com/xian-technology/xian-deploy/tree/main/roles/xian_malachite),
[deployment approval](/node/upgrading#independently-approve-a-deployment), and
[validator clock requirements](/node/malachite-localnet#synchronize-validator-host-clocks).

## Bootstrap and Snapshots

Prepare verifier-only homes for [certified replay or snapshot restore](/node/recovery-plans#malachite-replica-bootstrap).
Keep an archival source for replay and historical receipts. Leave the validator
key and its durable journal with the active signer. Follow the
[validator recovery procedure](/node/recovery-plans#malachite-validator-signing-and-recovery)
when moving or recovering signing authority.

## Public Exposure

Production validators keep RPC on loopback. Restrict consensus, relay, and
optional metrics to the approved private network. Use a separate replica for
application clients and archival queries. Publish its RPC or dashboard only
with an explicit access and rate-limit policy.

| Native deployment listener | Default |
| --- | --- |
| Consensus TCP | Private address on port 26656 |
| Transaction relay TCP | Private address on port 26658 |
| HTTP RPC | `http://127.0.0.1:26657` |
| Optional dashboard | `http://127.0.0.1:8080` |
| Optional consensus metrics | Private address on port 26660 |

[Localnet](/node/malachite-localnet#start-four-validators) uses its own loopback
ports, starting with 37000 for validator 0.
