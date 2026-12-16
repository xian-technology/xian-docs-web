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
5. Deploy the initial validator group together so it can reach quorum.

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

## Next Steps

- [Configuration](/node/configuration)
- [Starting, Stopping, and Monitoring](/node/managing)
- [Validator Operations Runbook](/node/validator-operations-runbook)
- [Recovery Plans](/node/recovery-plans)
