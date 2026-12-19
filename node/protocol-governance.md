# Protocol Governance and State Patches

The canonical `governance` contract supports two proposal kinds:

- `contract_call`: execute an approved contract call immediately
- `state_patch`: schedule a deterministic forward state patch

Governance decides what may happen. Every validator must also possess the exact
approved patch bundle before its activation height.

## Membership and Thresholds

Governance imports the configured membership contract, normally `validators`,
and snapshots members and voting weights when a proposal is created. Later
membership or power changes do not alter that proposal.

Checked-in local bundles use:

| Setting | Value |
| --- | ---: |
| approval threshold | 4/5 weighted power |
| proposal expiry | 7 days |
| normal patch delay | 20 blocks |
| emergency threshold | unanimous weighted power |
| emergency patch delay | 5 blocks |

The draft mainnet rehearsal bundle begins with a one-validator bootstrap
threshold. Accepted launch configuration is authoritative.

## Proposal Lifecycle

```mermaid
flowchart TD
  Propose["Active member proposes a contract call or state patch"]
  Snapshot["Snapshot voters, weights, expiry, and threshold"]
  FirstVote["Proposer casts the first yes vote"]
  Voting["Snapshotted members vote"]
  Outcome{"Outcome"}
  Approved["Approved"]
  Rejected["Rejected"]
  Expired["Expired"]
  Kind{"Proposal kind"}
  Execute["Execute contract call immediately"]
  Schedule["Schedule state patch activation"]

  Propose --> Snapshot --> FirstVote --> Voting --> Outcome
  Outcome -->|"yes threshold reached"| Approved --> Kind
  Outcome -->|"threshold is unreachable"| Rejected
  Outcome -->|"expiry handled by a later call"| Expired
  Kind -->|"contract_call"| Execute
  Kind -->|"state_patch"| Schedule
```

Contract calls execute through
`importlib.call(target_contract, target_function, kwargs)`.
Pass JSON booleans for `vote.support` and `propose_state_patch.emergency`.

## State Patch Proposal

A patch proposal identifies:

- unique `patch_id` matching `[a-z0-9][a-z0-9_-]{2,127}`
- exact `bundle_hash` as 64 lowercase hexadecimal SHA-256 digits
- future `activation_height`
- summary and optional URI
- whether emergency threshold/delay applies

Governance rejects malformed IDs and hashes before opening a vote. Check
that the digest matches the local inventory on each validator before voting.
Approval schedules the patch. A rejected vote sets the proposal and patch
to `rejected`. Once the voting window closes, calling `expire_proposal`
sets both to `expired`. Neither outcome schedules execution.
Votes are rejected after the activation height has passed. Approval within the
activation block can schedule its application at that block's commit boundary.
If the height is missed, submit a new proposal and patch bundle with a future
activation height.

## Local Bundle

Place bundles in:

```text
<prepared-node-home>/app/config/state-patches/
```

Minimal shape:

```json
{
  "version": 1,
  "patch_id": "metering_fix_1",
  "activation_height": 123456,
  "chain_id": "xian-malachite-local-1",
  "summary": "Correct deterministic state",
  "changes": [
    {"key": "con_example.value", "value": "patched"}
  ]
}
```

Bundle validation rejects unsafe IDs, non-positive heights, empty changes,
duplicate keys, and direct writes to derived VM artifacts. To replace contract
code, patch `contract_name.__source__`; the runtime derives canonical
`__xian_ir_v1__`. The source key must end exactly at `.__source__`. Additional
segments are rejected. Nodes compile replacement source when loading the
bundle so operators can catch compilation errors before voting.
Validators recursively sort JSON object keys in patch
values before applying them. Object key order leaves the bundle hash and state
root unchanged. Arrays retain their order.

The node also guards the chain settings it reads at startup:

- `__execution_policy` cannot be patched.
- `__evidence_policy` cannot be patched or deleted. The node maintains its
  retention target, duration-growth schedule and security checkpoints. A patch to
  `validators.config:unbonding_period_days` must use an integer from 0 through
  106750 and participates in the same automatic retention growth as a policy
  vote; it cannot reduce a previously required retention target.
- Native XIAN pool capabilities and identity are committed at genesis. [Runtime features](/node/runtime-features)

- `__fee_policy` can be patched to change the fee mode or the chi caps, but
  only to a policy node startup accepts: the canonical three-field object
  described in [Chain Chi Caps](/concepts/chi#chain-chi-caps). A bundle with an
  invalid, non-canonical or deleted fee policy is refused when the node loads
  it, so it never appears in the bundle inventory and is never applied. The
  new policy takes effect at the Commit of the activation block: transactions
  in that block still run under the old caps, and from the next block every
  node, running or restarted, admits, proposes, executes and simulates under
  the new one.

- `__chi_minimums` sets both [transaction minimums](/concepts/chi#transaction-minimums).
  Submit both positive integers together, preserving the current value of any
  field you want to keep. A smaller `bytes_per_chi` raises the size minimum.
  The node rejects deletion, unknown fields and values above the VM chi
  ceiling or 8,388,608 bytes respectively. At activation, `min_tx_chi` must
  fit the effective `max_tx_chi`. Include related cap changes in the same bundle.
  The new minimums govern transactions from the next block.

This entry restores the genesis minimums.

```json
{"key": "__chi_minimums", "value": {"min_tx_chi": 250, "bytes_per_chi": 16}}
```

Check signed account creation, rotation and recovery sizes before raising
either minimum. The strict localnet starts with `_accounts.policy.transition_chi`
of 4,096 chi. Wallets using that budget must still cover the largest signed
transition under the proposed settings.

The default of 1,500,000 chi per block applies to new networks. To adopt it
on a running chain, submit the full `__fee_policy` object with the chain's
current fee mode and per-transaction cap. For example, a paid chain with a
200,000 chi transaction cap can change just its block cap with this entry.

```json
{"key": "__fee_policy", "value": {"tx_fee_mode": "paid_metered", "max_tx_chi": 200000, "max_block_chi": 1500000}}
```

The new cap applies from the block after the activation block commits.
This change leaves `__chi_minimums` and the chi price unchanged.

## Activation

During `finalize_block` at the activation height, the runtime applies a patch
only when:

- governance approved it for that height
- the local bundle exists
- the local bundle hash matches the approved hash

A validator missing the exact bundle fails closed at activation. Distribute and
verify bundles on every validator before the vote reaches approval.

After application, governance records the block, time, block hash, and
execution hash. BDS can index the applied changes for historical inspection.

## Operator Procedure

1. Build and independently review the patch.
2. Verify its chain ID, activation height, changes, and hash.
3. Distribute the same file to every validator.
4. Confirm local inventories report the same hash.
5. Submit and vote on the proposal.
6. Monitor the activation block and compare app hashes across validators.
7. Archive the proposal, bundle, hash, transaction, and application evidence.

Use emergency mode only when the chain is progressing and validators already
have the bundle. It shortens the delay but remains a forward patch; it does not
rewrite finalized history.

## When Governance Is Not Enough

If the chain cannot finalize or validators disagree on app hash, an on-chain
proposal may be unable to complete. Stop divergent execution, agree on trusted
state and runtime off-chain, and use a reviewed [Recovery Plan](/node/recovery-plans).
Apply a governed forward patch after recovery if state correction is still
needed.

## Query Paths

```text
/state_patch_bundles
/scheduled_state_patches/<height>
/state_patches/limit=50/offset=0
/state_patch/<execution_hash>
/state_changes_for_patch/<execution_hash>
```

The first two are direct node queries. Historical applied-patch paths require
BDS.
