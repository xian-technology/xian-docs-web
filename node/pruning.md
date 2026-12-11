# Pruning and History Retention

## Malachite Replica Retention

Malachite keeps the full block and receipt history by default. Keep a separate
archival source for full replay and historical clients. To prune a stopped
verifier-only replica, run its local Xian application on the private socket
and confirm the archival source still serves the range you will remove.

```bash
xian-malachite --config ./replica/node.json prune-history \
  --retain-from "$FIRST_RETAINED_HEIGHT" --archive-confirmed
```

The command checks the exact committed application checkpoint and its evidence
policy before advancing the history floor. A block must exceed both the
evidence age in blocks and the evidence age in chain time before pruning. The
replica retains historical validator and time metadata for proof validation
and advertises the new floor to ValueSync and the committed history API.
Route older receipt and event requests to archival infrastructure. A BDS
index behind that floor needs the missing blocks from an archival source to
catch up. Pruning the replica leaves rows already indexed in PostgreSQL.

## Choose a Retention Floor

Retain enough history to cover indexer outages, incident response, and client
receipt lookups. Confirm an independent archive before removing a block
range. Record the floor in the operator runbook and query the archive for
history below it.

Consensus blocks and receipts, current LMDB state, and PostgreSQL indexed
rows are separate stores. Use a [certified recovery procedure](/node/recovery-plans)
to prepare a new replica.

For existing CometBFT deployments, follow the
[retention procedures for that release](https://github.com/xian-technology/xian-docs-web/blob/58492295be26fe32dafbf8d5d50c4d5f583f9785/node/pruning.md).
