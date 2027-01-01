# Recovery Plans

At startup and before offline pruning, the node checks the application's
chain ID against the consensus genesis. If the ID is missing or differs,
verify that both processes use the same release and the same genesis.

After height zero the application's LMDB must contain its commit marker,
including a nonempty application hash and the last committed block ID.
An initialized store with a missing marker cannot start as a fresh chain or
export a height-zero snapshot. At startup the node checks the height, timestamp, application root
and block ID against consensus history or a pending commit. On a mismatch, restore
matching stores or use certified recovery. Never edit the marker by hand.

For offline application snapshots, the `snapshot_max_metadata_bytes` limit
applies separately to the metadata inside the archive and the manifest beside
it. The default is 64 KiB for each. Check both when an export or import
reports oversized metadata. Keep each manifest beside its matching archive.
An export outside the local catalog leaves the listed snapshot in place.
New exports store each archive and manifest together in a hidden version
directory. After syncing the files and directories, the tool atomically
switches the requested path to a relative symbolic link. Use a local POSIX
volume supporting symlinks, directory locking, atomic rename and sync. Allow
space for older versions. To copy a catalog, preserve hidden directories and
links. To transfer a single backup, copy the regular files at `version_path`
and `manifest_path` together under their original names.

Listing checks metadata and size, warns about malformed records and continues.
To check the contents, run this command with the digest obtained independently.

```bash
xian-state-snapshot --home /path/to/node/app verify \
  --input-path ./application.tar.gz --expected-sha256 "$ARCHIVE_SHA256"
```

Verification and import check the archive and state digests against the
manifest. Older regular archives remain readable. After an interrupted export,
verify the active version before retrying. Stop the node and BDS writers
before importing and retain the matching consensus history.

Before offline import replaces node state, it checks the archive's pool,
validator key type and account policy against the selected genesis. It also
checks fee records and the chi rate. A height-zero snapshot must match the
genesis application hash and timestamp. Import and startup verify the V2
submission contract. If it is missing or damaged in committed state, restore
from a verified source. Startup will stop without installing a local copy.

Keep matching consensus history for a restart. An offline snapshot preserves
the committed block ID when the source has one. Older archives without that
ID can still be read as standalone application state. To restart after
height zero, use a snapshot with the matching block ID or certified recovery.

## Malachite Replica Bootstrap

Prepare a [replica home](/node/#fresh-malachite-network) with the agreed
genesis, independent network and peer TLS keys, and a verified peer roster.
Keep validator keys and signing history out of the archive.

### Authenticate a checkpoint

Obtain the chain ID, height, block hash, application root and archive
SHA-256 through an independent operator trust channel. When the operators
publish a delegated checkpoint, use the [trusted deployment controller](/node/upgrading#independently-approve-a-deployment)
to verify its descriptor. From the trusted `xian-deploy` checkout, use the
channel's pinned bootstrap root, metadata directory and persistent state.

```bash
python3 roles/xian_malachite/files/release_auth.py verify-checkpoint \
  --root "$ROOT" --root-sha256 "$ROOT_SHA256" \
  --repository "$REPOSITORY" --state "$STATE" --checkpoint "$CHECKPOINT"
```

This authenticates the exact descriptor bytes. Match its contents against
the expected chain and checkpoint before using the values below. The node
checks the archive and consensus certificates during restore. Stop on any
disagreement. A peer TLS pin alone cannot authenticate a checkpoint.

### Publish and Rehearse a Snapshot

Use two dedicated non-signing replicas with the same genesis. Stop the
source at height H. Check H with `xian node inspect --home "$SOURCE"`.
Wait until the independent witness has committed H+1 and stop it too.
Keep validators online. To produce one archive across two machines, run
the first command on the witness and transfer the resulting file to the
source before running the second.

```bash
xian snapshot witness --home "$WITNESS" --snapshot-height "$H" \
  --output "$OUTPUT/successor.bin"
xian snapshot export --home "$SOURCE" --witness "$OUTPUT/successor.bin" \
  --output "$OUTPUT/state.bin"
```

For scheduled publication, stage both stopped homes on one host or supply
the witness file with `--witness`. Have a supervisor run one job per fresh
pair. Keep catalog and scratch space outside both homes.

```bash
xian snapshot publish --home "$SOURCE" --witness-home "$WITNESS" \
  --directory "$CATALOG" --keep 3 --scratch-dir "$SCRATCH"
```

The job rehearses installation in a disposable replica before replacing
`index.json` atomically. Use a private local filesystem with directory
locking, hard links and atomic rename. Serve only listed archives. A
missing or corrupt prior generation stops rotation. Recover its original
bytes or preserve that directory and start a fresh catalog. Monitor job
failures and the latest published height. The job leaves services stopped.

Reserve `$CATALOG/.staging` for the publisher. If an earlier release left
an unmarked directory there, inspect it and move it aside before retrying.
The CLI cleans up only staging directories it recognizes as its own.

Authenticate the checkpoint independently of the catalog as described
above. Use a new prepared replica home with both processes stopped.

```bash
set -- --home "$REPLICA" --archive "$ARCHIVE" --chain-id "$CHAIN_ID" \
  --height "$HEIGHT" --block-hash "$BLOCK_HASH" --app-hash "$APP_HASH" \
  --sha256 "$ARCHIVE_SHA256"
xian snapshot verify "$@" --scratch-dir "$SCRATCH"
xian snapshot restore "$@"
```

`xian recovery validate` is an alias for the disposable verification drill.
Restore checks the archive again and refuses signer configurations or
conflicting stores. Retry interruptions with the same inputs. Provision
required state patches, start the replica and check `xian node health`.
Compare blocks, application roots and receipts against an independent
node. Keep [signer recovery](#malachite-validator-signing-and-recovery)
separate. State snapshots cannot reconstruct signing history.

### Install a Certified State Snapshot

Keep the replica's application and consensus processes stopped during installation.

```bash
xian-malachite --config ./replica/node.json snapshot-restore \
  --app-home ./replica/app --archive ./state.bin --height "$TRUSTED_HEIGHT" \
  --block-hash "$TRUSTED_BLOCK_HASH" --app-hash "$TRUSTED_APP_HASH" \
  --sha256 "$TRUSTED_ARCHIVE_SHA256"
```

The installer recomputes the LMDB root and verifies the certificates on the
snapshot block and its successor. The successor commits the snapshot root.
The trusted digest also authenticates the retained receipts and historical
validator context. The
archive contains no signer keys, WAL, or signer journal. If installation is
interrupted, retry with the same archive before starting the replica. The
installer accepts identical staged data and refuses to replace other stores.
Exit status 86 means the snapshot needs a [protocol](/node/upgrading#protocol-upgrades)
this release does not support. Install a newer release and retry; the same
applies to `snapshot-export`.

To publish a snapshot, stop a source replica at height H. Use a second stopped
archival replica that has committed H+1 as the witness. Both must use the same
genesis. Publish the command's checkpoint commitments through the operator
trust channel.

```bash
xian-malachite --config ./source/node.json snapshot-export \
  --app-home ./source/app --witness-config ./witness/node.json \
  --output ./state.bin
```

When the witness is on another host, inspect the stopped source with
`xian-abci --inspect-malachite-lmdb ./source/app/xian/lmdb` to get its exact
height. Copy only the witness file across hosts.

```bash
xian-malachite --config ./witness/node.json snapshot-witness \
  --snapshot-height "$HEIGHT" --output ./witness.bin
xian-malachite --config ./source/node.json snapshot-export \
  --app-home ./source/app --witness ./witness.bin --output ./state.bin
```

### Replay Certified History

ValueSync can fetch certified blocks from an archival peer. Before replay,
install the approved state-patch bundles used by that history. Xian verifies
each bundle against its on-chain approval. Keep the bundles needed for future
activations available to restored replicas as well.

Export committed public history from a stopped archival Malachite node. The
command reports the archive SHA-256, height, block hash, and application root.
Obtain these commitments through your operator trust channel before using an
archive.

```bash
xian-malachite --config ./node.json checkpoint-export --output ./checkpoint.bin
```

Start the prepared replica's Xian application on the configured private Unix socket, then replay
the verified archive before starting the consensus process.

```bash
xian-malachite --config ./replica/node.json checkpoint-restore \
  --archive ./checkpoint.bin --height "$TRUSTED_HEIGHT" \
  --block-hash "$TRUSTED_BLOCK_HASH" --app-hash "$TRUSTED_APP_HASH" \
  --sha256 "$TRUSTED_ARCHIVE_SHA256"
```

Replay verifies certificates, recomputes application state, and reconstructs
committed receipts. Its duration grows with the archive history. The
application process used for the replay exits when the replay disconnects.
Start both processes under the normal node supervisor after restore.

## Corrupted Block History

Each stored block carries a SHA-256 checksum over the whole stored record,
including its application hash, execution results and validator sets. Whenever
the node reads a block it checks that checksum and checks the block against its
certified hash, height, time and parent commit. A block that fails is never
served: the node logs `stored block failed its integrity check` with the
height, RPC reads of that height return an error, and syncing peers are sent
nothing for it and fetch it from another node. The node keeps validating new
blocks. Pruning, checkpoint export and snapshot validation stop at the damaged
height.

The running node counts every refusal in the
`xian_store_integrity_failures_total` counter on its `/metrics` endpoint,
labelled by the reader that hit it: `rpc`, `sync`, `prune` or `evidence`.
Alert on any increase. Checkpoint export and snapshot commands run against a
stopped node and report a damaged block as a command error. Stop the node and
restore its stores from a trusted certified snapshot or checkpoint, as in
[Malachite Replica Bootstrap](#malachite-replica-bootstrap).

A node refuses to open a chain store in another format with `chain store
format … is not supported`. Start it from a fresh home or restore a snapshot
taken by the same release.

## Malachite Validator Signing and Recovery

To restart a locally signed validator, keep its original network, peer TLS and
validator keys, application and Rust stores, consensus WAL, and signing journal
together. Fresh same-key recovery from a certified snapshot requires the
original remote signer and its authoritative journal.

An initialized node refuses to restart with a missing or empty consensus
WAL. A local signer also requires its bound journal and watermark table.
Do not initialize a local signer on a restored chain snapshot or recreate
an empty journal. Use the remote recovery procedure below if you retain
the original remote signer. Otherwise replace the lost signing identity
through governance.

For a remote validator signer, generate the consensus key on the signing
host with `signer-keygen --home "$SIGNER_HOME" --suite ml_dsa_65`. Use its
public key in the agreed genesis or a governed validator enrollment. Generate
the node's independent networking key with `keygen` and use its reported
peer ID to enroll the signer. Follow the [peer enrollment steps](/node/#fresh-malachite-network)
and supply `--network-key` and `--remote-signer-public-key` when preparing the node.
Peer TLS covers node traffic. Secure the signer connection separately.

On the signing host, bind the key and journal to the genesis and peer. Run
the signer under the site's service supervisor.

```bash
xian-malachite signer-init --home "$SIGNER_HOME" \
  --genesis "$GENESIS" --peer-id "$NODE_PEER_ID"
xian-malachite signer-serve --home "$SIGNER_HOME" \
  --genesis "$GENESIS" --peer-id "$NODE_PEER_ID"
```

On the validator host, forward the socket in the prepared node home to the
socket in the remote signing home. Use absolute paths for `NODE_HOME` on
the validator and `SIGNER_HOME` on the signing host. Run the forward as the
node-home owner, normally root when using the native deployment role. Set
`SIGNER_SSH_HOST` to the approved account that can access the remote signer
socket and preinstall its verified host key. Restrict the SSH identity to this
connection and supervise a single forward per validator.

```bash
ssh -NT -o BatchMode=yes -o StrictHostKeyChecking=yes \
  -o ExitOnForwardFailure=yes -o StreamLocalBindUnlink=yes \
  -o ServerAliveInterval=5 -o ServerAliveCountMax=2 \
  -L "$NODE_HOME/signer.sock:$SIGNER_HOME/signer.sock" "$SIGNER_SSH_HOST"
```

The node exits when a signer exchange fails. The signer accepts a new session
as soon as the old one ends, or after it was silent for 15 seconds. Restore the
forward before restarting the node. [OpenSSH socket forwarding](https://man.openbsd.org/ssh#L)

For a planned move, stop the old node and its forward. Move its matching
application and Rust stores, WAL, network key and peer TLS key together, then start the
replacement against the same signer. The signer keeps the consensus key and
durable journal throughout. Keep one authoritative signing home.

If the node stores or WAL are lost, restore a certified snapshot into a
fresh replica home using the original network key and peer TLS key. If the
peer seed may have been exposed, rotate its pin on all peers and restart them
before reconnecting. Before its first start,
configure the same remote signer. The certified height must cover every
height already signed. The signer records this boundary before it grants the
replacement session. If the signer key or authoritative journal is lost,
retire the old key and enroll a new validator key through governance.

On deployed Linux nodes, use the same signed image for these recovery
commands. The [deployment guide](https://github.com/xian-technology/xian-deploy/tree/main/roles/xian_malachite#replica-recovery)
covers running the commands against stopped container homes.
