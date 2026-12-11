# Architecture

Xian node operations are intentionally split across multiple repos so the
deterministic core, operator UX, and runtime backend stay cleanly separated.

## Repo Responsibilities

| Repo | Responsibility |
|------|----------------|
| `xian-cli` | operator-facing commands and local manifest/profile artifacts |
| `xian-stack` | Docker images, Compose topology, backend control surface |
| `xian-abci` | deterministic node process, query handling, config rendering |
| `xian-configs` | canonical network bundles and contract bundles |
| `xian-contracting` | canonical Rust compiler, native VM packages, deterministic storage/host helpers, local test harness |
| `xian-deploy` | remote Linux deployment of prepared homes and released images |
| `xian-py` | external SDK for apps, wallets, and transaction helpers |

## Runtime Shape

The localnet runs two native processes per validator. The Linux deployment
runs the same node and application together in a digest-pinned image.

```mermaid
flowchart TD
  Client["Client or dashboard"]
  Node["xian-malachite consensus node"]
  App["xian-abci deterministic application"]
  State["LMDB application state"]
  Store["redb consensus, block, and receipt store"]
  BDS["Optional indexed history"]

  Client -->|Node RPC| Node
  Node <-->|Private Unix socket| App
  Node --> Store
  App --> State
  Node -->|Committed history| BDS
```

The Rust node orders and relays transactions. The application executes them
and commits the next state root to LMDB. The node serves a block after both
processes agree on the committed checkpoint. BDS indexes the
[committed history feed](/api/#malachite-committed-history), which clients can
also replay from a saved height.

## Optional Services

- Dashboard and explorer: separate HTTP/WebSocket service backed by node RPC
- Monitoring: optional Prometheus/Grafana stack plus the Xian app metrics
  endpoint
- BDS: optional indexed storage layer with asynchronous block ingestion,
  automatic catch-up from node RPC, and replay/reindex tooling
- GraphQL: optional PostGraphile v5 layer over the BDS Postgres database for
  convenience queries only
- Host-backed storage growth comes from chain data, Xian state,
  and Postgres volumes rather than mutable growth inside a container image

These are not part of the deterministic execution path. The validator remains
authoritative for current-state reads through raw ABCI query, while BDS-backed
reads are indexed and eventually consistent.

## Deterministic Boundary

Consensus-sensitive behavior lives in `xian-abci` and `xian-contracting`:

- transaction validation and execution
- private application protocol and query handling
- state storage and app-hash generation
- instruction metering and linter rules

Runtime services such as Compose, dashboard, BDS, GraphQL, and supervisor
choice do not change consensus semantics.
