# Golden Path Implementation Log

Historical record of the documentation shipped alongside the original
golden-path rollout. For supported workflows, use the published guides linked
from [the docs home](../index.md).

## Completed

### 2026-03-23: SDK Watcher Slice

Repos changed:

- `xian-py`
- `xian-abci`
- `xian-docs-web`
- `xian-meta`

Docs updated:

- `tools/xian-py.md`
- `api/rest.md`

What was documented:

- `xian-py` now exposes typed node status reads
- block watching uses raw node RPC and can resume by height
- event watching uses indexed BDS reads and a stable `after_id` cursor
- the BDS REST/ABCI event surface now documents the `after_id` path for
  resumable consumers

### 2026-03-23: SDK Config And Retry Slice

Repos changed:

- `xian-py`
- `xian-docs-web`
- `xian-meta`

Docs updated:

- `tools/xian-py.md`

What was documented:

- explicit SDK config types for transport, retry, submission, and watcher
  defaults
- read-side retry policy and its boundaries
- watcher defaults coming from `XianClientConfig.watcher`

### 2026-03-24: SDK Application Helper Slice

Repos changed:

- `xian-py`
- `xian-docs-web`
- `xian-meta`

Docs updated:

- `tools/xian-py.md`

What was documented:

- higher-level helper clients for contract, token, event, and exact state-key
  access
- the intended “thin wrapper” role of those helpers
- practical examples for application-style usage

### 2026-03-24: SDK Service Integration Example Slice

Repos changed:

- `xian-py`
- `xian-docs-web`
- `xian-meta`

Docs updated:

- `tools/xian-py.md`

What was documented:

- the repo-level integration examples for:
  - an async FastAPI service
  - a resumable event worker
  - a synchronous admin / automation job
- how those examples fit the golden path as ordinary backend integration
  patterns
- the expectation that framework dependencies for the FastAPI example stay out
  of the base SDK install

### 2026-03-25: Contract Factory Deployment Slice

Repos changed:

- `xian-contracting`
- `xian-abci`
- `xian-docs-web`
- `xian-meta`

Docs updated:

- `smart-contracts/context.md`
- `reference/cheat-sheet.md`
- `reference/submission-internals.md`
- `reference/chi-costs.md`

What was documented:

- contracts can deploy child contracts again through `submission.submit_contract(...)`
- child module-body execution and `@construct` now run under explicit child deployment context
- deployed contracts now retain immutable deployment provenance
- BDS/indexers discover deployments from contract state writes, not only from outer transaction payload shape

### 2026-03-24: Whole-Stack Validation Follow-Up

Repos changed:

- `xian-py`
- `xian-docs-web`
- `xian-meta`

Docs updated:

- `tools/xian-py.md`
- `solution-packs/credits-ledger.md`

What was documented:

- the documented FastAPI and uvicorn examples now install via the optional
  `xian-py[app]` extra instead of assuming framework dependencies are present
- the deeper Credits Ledger walkthrough now reflects the live validated shape:
  authoritative chain reads, BDS indexed events, a resumable projection, and a
  thin API service running on top of the SDK helper layer

### 2026-03-24: Registry / Approval Live Validation Follow-Up

Repos changed:

- `xian-abci`
- `xian-py`
- `xian-docs-web`
- `xian-meta`

Docs updated:

- `tools/xian-py.md`
- `solution-packs/registry-approval.md`

What was documented:

- `xian-py` now exposes `call(...)` for decoded readonly contract hydration
  instead of forcing application code to unpack raw simulation envelopes
- the registry reference app now documents the live-validated pattern:
  indexed events as triggers, authoritative contract reads as hydration, and a
  local SQLite projection for operator-facing views
- the registry bootstrap flow now funds configured approvers by default so
  multi-signer approvals work in the documented local/reference path
- the stack now treats boolean ABCI state reads as first-class values instead
  of implicitly mislabeling them as integers

### 2026-03-24: Workflow Backend Live Validation Follow-Up

Repos changed:

- `xian-py`
- `xian-docs-web`
- `xian-meta`

Docs updated:

- `tools/xian-py.md`
- `solution-packs/workflow-backend.md`

What was documented:

- workflow processors and projections now treat indexed event fields as
  first-class by merging `data_indexed` and `data`
- the workflow bootstrap flow now funds configured workers by default so the
  documented processor path can actually claim and complete items
- the deeper workflow walkthrough now reflects the live-validated shape:
  one completed item path plus a separate cancelled item path, both matching
  projected and authoritative reads

### 2026-03-24: Credits Ledger Pack Slice

Repos changed:

- `xian-meta`
- `xian-configs`
- `xian-py`
- `xian-docs-web`

Docs updated:

- `solution-packs/index.md`
- `solution-packs/credits-ledger.md`
- `tools/xian-py.md`

What was documented:

- the public solution-pack concept and why packs are product patterns instead
  of generic tutorials
- the first Credits Ledger Pack
- the reusable contract asset in `xian-configs` and the pack-specific SDK
  examples in `xian-py`

### 2026-03-24: Registry / Approval Pack Slice

Repos changed:

- `xian-meta`
- `xian-configs`
- `xian-py`
- `xian-docs-web`

Docs updated:

- `solution-packs/index.md`
- `solution-packs/registry-approval.md`
- `tools/xian-py.md`

What was documented:

- the second reference solution pack built around shared registry state and
  approval flow
- the reusable registry and approval contracts in `xian-configs`
- the pack-specific SDK examples in `xian-py`

### 2026-03-24: Workflow Backend Pack Slice

Repos changed:

- `xian-meta`
- `xian-configs`
- `xian-py`
- `xian-docs-web`

Docs updated:

- `solution-packs/index.md`
- `solution-packs/workflow-backend.md`
- `tools/xian-py.md`

What was documented:

- the third reference solution pack built around a job-style workflow backend
- the reusable workflow contract in `xian-configs`
- the pack-specific SDK examples in `xian-py`

### 2026-03-24: Credits Ledger Reference-App Slice

Repos changed:

- `xian-meta`
- `xian-py`
- `xian-docs-web`

Docs updated:

- `tools/xian-py.md`
- `solution-packs/index.md`
- `solution-packs/credits-ledger.md`

What was documented:

- the Credits Ledger Pack is now also the first deeper reference-app slice
- the reference-app pattern combines:
  - an authoritative on-chain ledger
  - indexed BDS events
  - a local SQLite projection
  - an API service that serves both authoritative and projected reads
- the projector worker, projection database path, and the richer API routes
  for account activity and summary views

### 2026-03-24: Registry / Approval Reference-App Slice

Repos changed:

- `xian-meta`
- `xian-py`
- `xian-docs-web`

Docs updated:

- `tools/xian-py.md`
- `solution-packs/index.md`
- `solution-packs/registry-approval.md`

What was documented:

- the Registry / Approval Pack is now also the second deeper reference-app
  slice
- the reference-app pattern combines:
  - authoritative approval and registry contracts
  - indexed BDS events as workflow triggers
  - a local SQLite projection
  - projector hydration from authoritative contract reads
  - an API service that serves both on-chain reads and projected workflow
    views
- the projector worker, projection database path, and the richer API routes
  for records, pending proposals, approvals, and workflow activity

### 2026-03-24: Workflow Backend Reference-App Slice

Repos changed:

- `xian-meta`
- `xian-py`
- `xian-docs-web`

Docs updated:

- `tools/xian-py.md`
- `solution-packs/index.md`
- `solution-packs/workflow-backend.md`

What was documented:

- the Workflow Backend Pack is now also the third deeper reference-app slice
- the reference-app pattern combines:
  - an authoritative workflow contract
  - a processor worker
  - indexed BDS events as projection triggers
  - a local SQLite projection
  - projector hydration from authoritative `get_item` reads
  - an API service that serves both on-chain reads and projected queue views
- the processor worker, projector worker, projection database path, and the
  richer API routes for queue summaries, items, and workflow activity

### 2026-03-25: Reusable Projector Primitive Slice

Repos changed:

- `xian-py`
- `xian-docs-web`
- `xian-meta`

Docs updated:

- `tools/xian-py.md`

What was documented:

- `xian-py` now exposes reusable projector / projection primitives:
  `merged_event_payload`, `SQLiteProjectionState`, `EventSource`,
  `EventProjector`, and `EventProjectorError`
- the three deeper reference apps now build on this shared layer instead of
  each carrying their own event-loop and cursor implementation
- the intended SDK boundary is now clearer:
  - the SDK owns repetitive event polling, ordering, and cursor plumbing
  - application code still owns domain-specific tables, hydration, and apply
    logic

### 2026-03-26: Proof-Backed Shielded Note Slice

Repos changed:

- `xian-contracting`
- `xian-contracts`
- `xian-docs-web`
- `xian-meta`

Docs updated:

- `smart-contracts/stdlib/zk.md`
- `.vitepress/config.ts`

What was documented:

- the zk runtime docs now reflect the real shielded-note contract usage pattern
- public docs now explicitly call out canonical BN254 field-input requirements
- the smart-contract sidebar now exposes the `zk` page directly

## Next Docs Slice

When the next operator or zk/privacy slice lands, update:

- the affected public docs pages
- any contract-runtime or proving docs that changed materially
- this file with the new completed slice
