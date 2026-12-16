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
For [post-quantum security](/concepts/post-quantum-security), use the
strict profile and verify the peer and release settings separately.

## Check compatibility first

The peer enrollment commands below require matching **source builds**
until an approved release includes them. CLI v0.4.0 and ABCI v0.12.0
lack the full workflow. For a local rehearsal, use this tested set of
source revisions with the [localnet build instructions](/node/malachite-localnet#prepare-the-workspace).

| Component | Source commit |
| --- | --- |
| CLI | [9d511dc7](https://github.com/xian-technology/xian-cli/commit/9d511dc7bf6b1b41e1350cb2dcb78297351833c8) |
| ABCI and Malachite | [8b9d27db](https://github.com/xian-technology/xian-abci/commit/8b9d27dbb9ed3d835b880269430fb0361491a63f) |
| Compiler and VM | [d69425f8](https://github.com/xian-technology/xian-contracting/commit/d69425f803bc11e30ed6d5ce75c02b12cff92bd4) |

From the workspace root, check the installed VM and available commands.

```bash
uv run --project xian-cli python -c 'import xian_vm_core as vm; print(vm.runtime_info("xian_vm_v2")["execution_revision"])'
uv run --project xian-cli xian node malachite prepare --help
xian-abci/malachite-node/target/release/xian-malachite peer-keygen --help
```

Expect `xvm-execution-20`, both peer options below and a working
`peer-keygen` command. The published VM 0.3.1 implements revision 17.
Use fresh genesis for revision 20. Preserve older data and replay it
with its pinned image. To join an existing network, follow its approved
release manifest and execution policy. A local build does not authorize
a validator deployment.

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

Generate a separate transport identity on each host with
`xian-malachite peer-keygen --output peer-tls.key`. Exchange the printed
`peer_tls_pin` (SHA-256 of the DER-encoded SubjectPublicKeyInfo) and public
peer ID over an independently authenticated channel.
For each host, prepare a JSON array containing only its trusted remote peers.
Use one object per peer with `peer_id`, `pin` (64 hex digits) and, for
transaction relay access, `relay` such as `10.0.5.1:26658`. The consensus
multiaddress must end in `/p2p/<peer_id>`. Keep each seed private at mode 0600.
Use separate regular files without symlinks. Each authenticated relay peer
can hold one inbound connection at a time.

Put the matching CLI and native binary on your PATH. For deployment,
verify the signed release first. Prepare a new home on each host. Pass one
`--peer` per consensus multiaddress and one `--relay-peer` per transaction
relay address.

```bash
xian node malachite prepare --home "$NODE_HOME" --moniker "$MONIKER" \
  --genesis "$GENESIS" --genesis-sha256 "$GENESIS_SHA256" \
  --private-ip "$PRIVATE_IP" --network-key "$NETWORK_KEY" \
  --peer-tls-key "$PEER_TLS_KEY" --peer-roster "$PEER_ROSTER" \
  --peer "$CONSENSUS_PEER" --relay-peer "$RELAY_PEER"
```

This prepares a replica. For a validator, add `--validator-key` for local
signing or `--remote-signer-public-key` for remote signing. Keep
[validator clocks synchronized](/node/malachite-localnet#synchronize-validator-host-clocks)
for live proposal validation.

When joining an existing network, get its original genesis and trusted
digest from the operators. Arrange reciprocal peer enrollment, then use
the same preparation command with a new home. Follow the
[replica bootstrap procedure](/node/recovery-plans#malachite-replica-bootstrap)
to catch up. Voting requires admission to the network's validator set.
For an existing signer, follow the signing recovery procedure above to
preserve the signing history.

Key separation checks run automatically during preparation, startup and
certified validator changes. A node blocks a conflicting remote peer on
both services, including open connections, for the rest of the process.
A conflict with its own network
or TLS seed stops that node. Coordinate a fresh peer identity, update
affected rosters and inventory digests, and follow the recovery procedure
if the signer is bound to the old peer ID. Preserve the signing journal.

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
accounts require hybrid authorization. The deployment role pins the
prepared `config_sha256` and local `peer_tls_pin`. Both peer services
require fresh mutual ML-DSA-65 authentication over TLS 1.3 with
[X25519MLKEM768](https://www.rfc-editor.org/rfc/rfc10024.html) and AES-256-GCM.
The inner Noise identity must match the peer roster. Keep the private network
and firewall controls. To revoke access, isolate the peer, update every
affected roster and inventory digest, then restart those nodes.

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
