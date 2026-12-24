# Node Operations

Use the following repositories to run a node.

- `xian-cli`: localnets, operator bundles, node preparation and workspace diagnostics
- `xian-stack`: release images, localnet runtime and integration tests
- `xian-abci`: native consensus node, deterministic application, snapshots, BDS, metrics, and
  optional dashboard
- `xian-configs`: manifests, system contracts and genesis bundles
- `xian-deploy`: remote Linux deployment playbooks

Use a [localnet](/node/malachite-localnet) for development. For an operator
network, verify its approved genesis, software and peer roster. The
[strict profile](/concepts/post-quantum-security) requires hybrid account
signatures and authenticated peers.

## Check compatibility first

For a release deployment, use the component commits in the selected
[stack manifest](https://github.com/xian-technology/xian-stack/blob/main/release-manifest.json)
at the approved tag. Build the consensus node and application from the same
`xian-abci` checkout.

After [building a localnet](/node/malachite-localnet#prepare-the-workspace),
check the runtime from the workspace root.

```bash
uv run --project xian-abci --no-sync python -c 'import xian_vm_core as vm; print(vm.runtime_info("xian_vm_v2"))'
uv run --project xian-cli --no-sync xian node malachite prepare --help
xian-abci/malachite-node/target/release/xian-malachite peer-keygen --help
```

Compare the VM revisions with the [execution policy](/node/upgrading#execution-policy).
For strict networking, check that `prepare` accepts `--peer-tls-key` and
`--peer-roster` and that the node provides `peer-keygen`.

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

Use the [strict account bundle format](/node/configuration#genesis).
Reconcile each token separately against the approved balances. Check
control of accounts that hold only a non-native token and arrange XIAN
for their first fee. The native balance scan does not establish custody
of those accounts.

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

This prepares a replica for the default integrated image. For the Python-free
image, add `--runtime native --metrics` and follow the
[native installation steps](/node/installation#python-free-validator).
For a validator, add `--validator-key` for local
signing or `--remote-signer-public-key` for remote signing. Keep
[validator clocks synchronized](/node/malachite-localnet#synchronize-validator-host-clocks)
for live proposal validation.

When joining an existing network, get its original genesis and trusted
digest from the operators. Arrange reciprocal peer enrollment, then use
the same preparation command with a new home. Follow the
[replica bootstrap procedure](/node/recovery-plans#malachite-replica-bootstrap)
to catch up. Voting requires admission to the network's validator set.

A home keeps the role of its first start: a replica that has run cannot
become a validator. Configure the validator key or remote signer before the
first start. With a local key the node must sync from genesis. A home restored
from a snapshot accepts only a remote signer.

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
