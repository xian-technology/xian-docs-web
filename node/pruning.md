# Pruning and History Retention

## Automatic Retention

Every node keeps its available history by default. First verify that an
independent archive serves older blocks and receipts. To limit history,
add the following options to `xian node malachite prepare` for a replica.
Choose a minimum window of at least two blocks and size it for your workload.

```bash
--retention-profile replica --keep-blocks "$WINDOW" --archive-confirmed
```

Use `validator` instead of `replica` for a local or remote signer. The
equivalent field in `node.json` for an unsigned replica is shown below.
The window is an example, not a disk usage limit.

```json
{"retention":{"profile":"replica","keep_blocks":250000,"archive_confirmed":true}}
```

### Set a history budget in GB

For a signing validator with an independent archive, add these options to
`xian node malachite prepare` to target 100 GB of block and receipt history.

```bash
--retention-profile validator --max-history-gb 100 --archive-confirmed
```

For an existing validator, set the top-level `retention` field in
`node.json` and restart the node. Verify archive coverage first. Use
`replica` for an unsigned node.

```json
{"retention":{"profile":"validator","max_history_gb":100,"archive_confirmed":true}}
```

The budget accepts positive whole GB (1 GB = 1,000,000,000 bytes). The
node removes the oldest eligible blocks only when the encoded blocks and
receipts exceed that size. It keeps at least two blocks. Set `keep_blocks`
or pass `--keep-blocks` to protect a larger minimum. Evidence requirements,
a lagging indexer or a maintenance backlog can keep history above budget.

Leave disk space for database overhead, transaction indexes, application
state, signing history, logs and snapshots. The budget excludes these.
Monitor free space because the database can reuse pages without shrinking
the file. After a restart the node measures history in the background.

### What can be pruned

Both pruning paths require the application's committed checkpoint to match
the node. A block must be older than both evidence limits. The local
application's `/retention_policy` query reports `indexed_height`. A null
value means BDS is disabled. Zero blocks pruning when the index cannot be
verified. A positive value protects that indexed block and all successors.
Provide independent archive access for external indexers.

Online pruning defers when a commit is pending or the head changes. Each
batch handles at most 64 blocks and 8,192 transactions with a 16 MiB target
and room for one larger decision. Freed pages can be reused while the file
stays large. Track [disk growth](/node/managing#measure-storage-growth)
and the actual floor. Returning to archive mode preserves the remaining
history. To recover missing blocks, replay from a complete source.

A new node syncs block by block from its peers. If all of them have pruned
a height it needs, it stays there and `/ready` keeps answering
`consensus is catching up`. After one minute the node logs the warning
`cannot catch up: no peer offers block N`. It repeats after ten minutes and
then every hour. The same warning appears when no peer is reachable. Give the
node a peer with the full history or start it from a
[certified snapshot](/node/recovery-plans#install-a-certified-state-snapshot).

## Malachite Replica Retention

Malachite keeps the full block and receipt history by default. Keep a separate
archival source for full replay and historical clients. To prune a stopped
verifier-only replica, run its local Xian application on the private socket
and confirm the archival source still serves the range you will remove.

```bash
xian node inspect --home ./replica
xian node prune --home ./replica --retain-from "$FIRST_RETAINED_HEIGHT" --dry-run
# After reviewing the preview and independently checking archive coverage
xian node prune --home ./replica --retain-from "$FIRST_RETAINED_HEIGHT" --archive-confirmed
```

Inspection alone requires only the stopped consensus store. It takes the
database lock, refuses repairs and reports the retained endpoints, hashes
and pending decision status. It cannot certify application state or approve
a validator restart. Both prune commands need the local application.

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
