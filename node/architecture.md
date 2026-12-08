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

The integrated image runs `xian-abci` alongside the network's consensus
engine. The manifest-backed CometBFT stack uses the `xian-cli` and
`xian-stack` workflow below. [Native Malachite deployment](/node/#fresh-malachite-network)
uses a prepared home with the native image.

On Malachite, the Rust node orders transactions, relays them to peers, and
publishes blocks and receipts. The Xian application executes transactions
over a private Unix socket and commits state to LMDB. The node serves a block
after both processes agree on its committed checkpoint. BDS indexes the
[committed history feed](/api/#malachite-committed-history), which clients
can also replay from a saved height.

```mermaid
flowchart TD
  Operator["Operator"]
  CLI["xian-cli"]
  Stack["xian-stack backend"]
  Container["Integrated node container"]
  ABCI["xian-abci"]
  Comet["CometBFT"]

  Operator --> CLI
  CLI --> Stack
  Stack --> Container
  Container --> ABCI
  Container --> Comet
  Comet <--> ABCI
```

One container is simple to run and upgrade, uses an immutable image, and
supervises both processes natively. The dashboard runs from the same image as
a separate container.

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
- ABCI request handling
- state storage and app-hash generation
- instruction metering and linter rules

Runtime services such as Compose, dashboard, BDS, GraphQL, and supervisor
choice do not change consensus semantics.
