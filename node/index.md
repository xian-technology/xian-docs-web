# Node Operations

The operator path spans several focused repositories:

- `xian-cli`: network, profile, node lifecycle, recovery, and diagnostics
- `xian-stack`: images, Compose topology, localnet, monitoring, and backend
  commands
- `xian-abci`: native consensus node, deterministic application, snapshots, BDS, metrics, and
  optional dashboard
- `xian-configs`: manifests, templates, genesis bundles, and launch assets
- `xian-deploy`: remote Linux deployment playbooks

There is no public testnet or mainnet. Use a local
network or an explicitly accepted operator manifest.

## Local Workflow

[Start a native localnet](/node/malachite-localnet) with `xian network localnet`.
The localnet runs one or more Rust consensus nodes, each with a Xian application
process and a private home. Use the reported loopback RPC with the CLI, SDKs,
or optional dashboard.

## Fresh Malachite Network

Agree on one genesis file and independently verify its SHA-256 before
provisioning. Generate a networking identity for each node with
`xian-malachite keygen --output network.key`. For a strict genesis with local
signing, generate the separate validator key with
`xian-malachite keygen --suite ml_dsa_65 --output validator.key`. For remote
signing, stage the key on the signing host and follow the
[signer enrollment guide](/node/recovery-plans#malachite-validator-signing-and-recovery).
Collect only the public key and consensus address for the genesis roster.

Check [custody for every funded account](/concepts/account-security) on a
strict network. Before committing genesis, the application checks the final
state including reward entries. It requires a valid chi rate, the supported
execution policy and the same evidence policy agreed with consensus.

Prepare a new home on each host using the released native binary. Pass one
`--peer` per consensus multiaddress and one `--relay-peer` per transaction
relay address.

```bash
xian node malachite prepare --home "$NODE_HOME" --moniker "$MONIKER" \
  --genesis "$GENESIS" --genesis-sha256 "$GENESIS_SHA256" \
  --private-ip "$PRIVATE_IP" --network-key "$NETWORK_KEY" \
  --peer "$CONSENSUS_PEER" --relay-peer "$RELAY_PEER"
```

This prepares a replica. For a validator, add `--validator-key` for local
signing or `--remote-signer-public-key` for remote signing. Keep
[validator clocks synchronized](/node/malachite-localnet#synchronize-validator-host-clocks)
for live proposal validation.

Use the native deployment playbook with an independently accepted signed
release manifest and pinned image digest. Start the initial validator group
together so it can reach quorum. Keep RPC loopback-bound on validators and
restrict consensus, relay, and optional metrics traffic to the approved
private network. The node reports readiness at `/ready` once the Rust and
application checkpoints agree on a recent block. Before moving a production
quorum to a release, rehearse validator recovery and snapshot restore on
independent hosts. Keep an archival replica for
[bootstrap and replay](/node/recovery-plans#malachite-replica-bootstrap).
[Native deployment guide](https://github.com/xian-technology/xian-deploy/tree/main/roles/xian_malachite)

In a strict genesis, ML-DSA-65 protects validator signatures and version-2
accounts require hybrid authorization. The separate libp2p network identity
uses Ed25519, and the TCP transport uses X25519 Noise. Use an operator-managed,
authenticated private network for validator traffic. Operators who want the
protection of a preshared-key WireGuard mesh must provision their own overlay
and keys for the native deployment. [libp2p Noise specification](https://github.com/libp2p/specs/blob/master/noise/README.md)

## Runtime Shape

The node image runs `xian-malachite` and `xian-abci` as supervised processes.
The Rust node exposes RPC and connects to the deterministic application over a
private Unix socket.

Dashboard, BDS, GraphQL, monitoring, and other sidecars do not participate in
consensus. Enable each service according to the purpose and exposure of the deployment.

## Documentation Map

- [Architecture](/node/architecture)
- [Malachite Localnet](/node/malachite-localnet)
- [Requirements](/node/requirements)
- [Performance and Capacity](/node/performance)
- [Installation and Setup](/node/installation)
- [Config Taxonomy](/node/config-taxonomy)
- [Configuration](/node/configuration)
- [Node Profiles](/node/profiles)
- [Runtime Features](/node/runtime-features)
- [Starting, Stopping and Monitoring](/node/managing)
- [Pruning and Retention](/node/pruning)
- [Recovery Plans](/node/recovery-plans)
- [Upgrading](/node/upgrading)
- [Becoming a Validator](/node/validators)
- [Validator Operations Runbook](/node/validator-operations-runbook)
- [Validator Responsibilities](/node/validator-responsibilities)
- [Staking Mechanics](/node/staking)
- [Protocol Governance and State Patches](/node/protocol-governance)
- [Governance Web Console](/node/governance-web)
- [Localnet and Release Validation](/node/localnet-e2e)
- [Local DEX Bootstrap](/node/local-dex-bootstrap)
