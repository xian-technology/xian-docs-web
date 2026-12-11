# The Application Boundary

A Xian node runs Malachite consensus and the deterministic application as two
processes. They communicate through a versioned private Unix socket. Client
requests go to the node's HTTP RPC, including the familiar `abci_query` method.

## What the Consensus Node Owns

`xian-malachite` handles peer networking, the bounded transaction queue and
relay, proposal and vote coordination, and certified block history. It
publishes blocks, execution receipts, and current-state query results at the
committed checkpoint.

## What the Application Owns

`xian-abci` checks transaction and proposal inputs, executes the decided
sequence through `xian_vm_v2`, and commits the resulting state in LMDB. It
also serves contract state, read-only simulation, and optional indexed
queries.

## Transaction Path Across the Boundary

1. A client submits signed bytes through the node RPC. The node checks
   admission before queuing and relaying the transaction.
2. The proposer selects transactions within the byte and chi limits.
   Validators check the ordered proposal against the committed parent.
3. Malachite decides the block. The application stages execution and returns
   transaction results, validator updates, and the next application root.
4. The node stores the decided block and receipts. The application commits
   the exact block ID, height, and root in LMDB. Once both stores agree, the
   node publishes the checkpoint and advances the RPC head.

A pending checkpoint lets the node finish or verify the interrupted commit
during startup. Public reads use separate bounded sessions to keep application
queries and indexer delays off the consensus path.

## Query Surfaces

Use the node RPC for chain status, blocks, and receipts. Use `abci_query` for
current contract state, metadata, simulation, and optional BDS reads. The
dashboard uses the same RPC to provide explorer and WebSocket views.

The client-facing JSON follows CometBFT conventions for supported methods.
Malachite commit certificates use their own wire format. See
[APIs and Interfaces](/api/) and [Transaction Lifecycle](/concepts/transaction-lifecycle).

## Previous CometBFT Deployments

For existing CometBFT deployments, use the
[ABCI lifecycle for that release](https://github.com/xian-technology/xian-docs-web/blob/58492295be26fe32dafbf8d5d50c4d5f583f9785/concepts/abci.md).
