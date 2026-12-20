# Installation and Deployment

Use the [localnet guide](/node/malachite-localnet) for a native development
chain. For a validator or replica on a private operator network, prepare the
node from the agreed genesis and install a verified node image on Linux.

## Prepare the Workspace

Install Git, Python 3.14, `uv`, and the Rust toolchain from
[System Requirements](/node/requirements). Use [sibling checkouts](/getting-started/dev-environment#recommended-workspace) of
`xian-cli`, `xian-stack`, `xian-abci`, `xian-configs`, `xian-contracting`,
and `xian-py`. Build the Rust node and install the Xian application from the
same node revision.

```bash
uv sync --project xian-cli --frozen
uv run --project xian-cli --no-sync xian --help
cargo build --locked --release --manifest-path xian-abci/malachite-node/Cargo.toml
```

## Deploy on Linux

1. Approve the chain ID, genesis digest, validator roster, and exact image
   digest with the other operators.
2. Generate independent networking and peer TLS keys for every node.
   Validators also need a dedicated consensus key or remote signer. Prepare each home
   with the native [network preparation workflow](/node/#fresh-malachite-network).
   Supply the original private seed files (mode 0600) directly. Preparation
   rejects symlinks and key files accessible to the group or other users.
3. Install each prepared home privately. On a standard rootful Docker host,
   the directory uses mode 0700 and private key files use mode 0600.
   Keep the node configuration, genesis, application storage directory,
   consensus database and WAL inside the mounted home without symlinks.
4. Configure the private [deployment inventory](/node/configuration#remote-inventory)
   and [approve the signed release](/node/upgrading#independently-approve-a-deployment).
5. For the Python-free runtime, complete the [additional steps](#python-free-validator)
   before starting any nodes. Deploy the initial validator group together
   so it can reach quorum.

Run from the `xian-deploy` checkout with `INVENTORY` set to your private inventory path.

```bash
ansible-playbook -i "$INVENTORY" playbooks/deploy.yml
ansible-playbook -i "$INVENTORY" playbooks/health.yml
```

Use the checked-in playbooks from the same `xian-deploy` release as the
inventory schema. Verify trusted time synchronization, peer reachability,
chain ID, and readiness before routing traffic to the deployment. The
[deployment role](https://github.com/xian-technology/xian-deploy/tree/main/roles/xian_malachite)
describes the inventory variables and stopped-node maintenance commands.

## Python-free validator

The current signed release uses the integrated image. The native runtime
is opt-in and requires its own approved release. Use the
[local rehearsal](/node/localnet-e2e#packaged-validator-rehearsal) for
unsigned images. Python remains a dependency for Ansible on the controller
and managed host. Neither validator process uses Python.

Prepare a fresh home with `--runtime native --metrics` in step 2. Install
it for UID and GID 10001 with directory mode 0700 and file mode 0600.
The CLI places `genesis.json` beside `node.json` and leaves `app/` absent.
Select `xian_malachite_runtime: native` in inventory. Keep existing homes
and signing journals separate. Never run two signers for one identity.

After step 4, run the preflight from the controller. It verifies the
release, updates trusted release state, pulls the pinned image and checks
the prepared identities without starting consensus.

```bash
ansible-playbook -i "$INVENTORY" playbooks/verify.yml
```

On each Linux host, use the exact approved digest reference for `IMAGE`
and the absolute private home path for `NODE_HOME`. Initialize once.

```bash
docker run --rm --pull never --network none --read-only --cap-drop ALL \
  --security-opt no-new-privileges:true \
  --mount "type=bind,source=$NODE_HOME,target=/var/lib/xian/malachite" \
  "$IMAGE" init
```

For certified snapshot recovery on a fresh non-signing replica, use
`init-snapshot` in place of `init` and complete the
[snapshot restore](https://github.com/xian-technology/xian-deploy/tree/main/roles/xian_malachite#certified-state-snapshot)
before deployment. Continue with the deployment and health playbooks above.

## Next Steps

- [Configuration](/node/configuration)
- [Starting, Stopping, and Monitoring](/node/managing)
- [Validator Operations Runbook](/node/validator-operations-runbook)
- [Recovery Plans](/node/recovery-plans)
