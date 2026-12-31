# Node Roles and Profiles

Choose a home and service configuration for the job each host performs.
Every native Linux deployment needs independent networking and peer TLS
keys plus an [authenticated peer roster](/node/#fresh-malachite-network).

Set `xian_malachite_profile` in the private `xian-deploy` inventory.
Use a release with signing telemetry. Prepare one home and a separate
runtime directory per host.

| Profile | Identity and services |
| --- | --- |
| `validator` | One approved local or remote signer. The role checks time synchronization and the signing session. |
| `rpc` | Unsigned replica for verified reads. Protect external access through a separate gateway. |
| `archive` | Unsigned replica retaining history from height one. Verify old blocks and receipts independently. |
| `indexer` | Unsigned BDS replica with PostgreSQL 18 and optional readiness-gated GraphQL. |

Use `--metrics` during home preparation. Enable application metrics in
`app/config/xian.toml` on the private host address and restrict ports
26660 and 9108 to monitoring. Pin the exact bytes of `node.json` and
`app/config/xian.toml` with `xian_malachite_config_sha256` and
`xian_malachite_app_sha256`. Install Python 3.14 on every host.
The deployment helpers use `/usr/bin/python3.14`. For a different installation,
set `xian_malachite_profile_python` to its absolute path in inventory.
The validator service account must be able to run it for the clock check.

Choose [retention](/node/pruning) separately. Keep full history
on archives and verify that an indexer has sufficient source history.

Keep `app/xian/lmdb`, its `data.mdb` and `lock.mdb` files, and the private
indexer credential directory in their expected locations. Avoid symlinks
on these paths. A container can resolve a link to a different file.

On an indexer, independently approve digest-pinned images for PostgreSQL
and any GraphQL service. Keep the database on loopback port 55432 and the
optional GraphQL proxy on loopback port 5000. Back up the private runtime
credentials with the database. The writer and read-only account have
distinct credentials. Follow `roles/xian_malachite/PROFILES.md` in
`xian-deploy` for the inventory and application settings. To change roles,
prepare a separate host and follow the approved handoff procedure.

## Change Peer Bindings

The full-mesh planner in `xian-deploy` expects a JSON array containing
every node, including the target. Each entry supplies the independently
verified `peer_id`, TLS `pin`, unique private IPv4 `ip` and boolean `relay`.
Review all additions and removals. Omitting a peer revokes its binding.

```bash
python3 scripts/peer_roster.py plan --config ./node.json \
  --roster ./roster.json --peer-id "$ID" --pin "$PIN" --output ./candidate.json
diff -u ./node.json ./candidate.json
```

Have another operator approve the exact candidate digest. Keep the old
configuration pin in inventory and set `xian_peer_roster`,
`xian_peer_next_sha256` and `xian_peer_quorum_hosts` as described in
`docs/PEER_ROSTER.md`. Freeze membership changes and concurrent restarts.
Require a healthy, mutually connected set of other validators with strictly
more than two thirds of voting power. Roll one host at a time.

```bash
ansible-playbook -i "$INVENTORY" playbooks/peer-roster.yml --limit "$TARGET"
```

Confirm progress, identity, peer connectivity and any expected signing.
Record the new digest as current before moving on. Isolate a revoked peer
immediately and keep it isolated until all affected hosts have restarted.
Handle voting membership through [governance](/node/validators) separately.

## Local Genesis Profiles

For local development, set `--genesis-profile` during
[localnet initialization](/node/malachite-localnet). Select `standard` for
Ed25519 validators and Ed25519 accounts, `strict` for hybrid account
authorization with ML-DSA-65 validators, or `matrict` for an isolated
experimental private-pool chain.

Set runtime listeners, peers, and optional services in the prepared home
and approved deployment inventory. Keep execution and security policy in the
agreed genesis. See [Configuration](/node/configuration) and
[Runtime Features](/node/runtime-features).
