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

`check-config` requires `abci_genesis.hash` to encode 32 bytes as hexadecimal
text. The application starts at height zero. When present, `abci_genesis.number`
must be zero.

The checked-in draft mainnet assets rehearse a single-validator Malachite
genesis and record schema-two release provenance. Before a public launch,
operators must approve the final validator roster and publish only public keys,
genesis SHA-256, network peers and independent snapshot trust material.
Keep signing secrets on the signer. Use the draft allocations for rehearsal only.

The version 1 allocation file in `xian-configs` accepts XIAN balances only.
Manifest validation renders the draft or final mainnet genesis and checks
each XIAN balance and total supply against `mainnet_allocations.json`.
The sync and validation commands reject additional asset fields. For a final
mainnet manifest, validation checks that every funded named account has
compiled contract code in the pinned genesis. A final mainnet bundle also
requires strict account policy v2 and custody records for funded public keys. The draft funds an undeployed
`team_lock`. Resolve its custody before finalizing. Reconcile each allocation
with the source ledger and rehearse a spend under the chosen account or
contract policy.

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

Use the same node release across the validator set. The transaction relay
negotiates `XIANTX02` and rejects incompatible peers. Coordinate upgrades
across nodes. Configure both consensus and transaction relay peers so that
validators can [reconstruct compact proposals](/node/performance#transaction-relay-and-compact-proposals).
Transaction requests use the established relay connection and require no
additional listener.

## Remote Inventory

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
