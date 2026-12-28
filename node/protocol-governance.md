# Protocol Governance and State Patches

[Network Governance](/concepts/governance) gives an overview of all votes. This
page covers the `governance` contract, which supports four proposal kinds:

- `contract_call`: execute an approved contract call immediately
- `state_patch`: schedule a deterministic forward state patch
- `protocol_upgrade`: change the execution rules at an agreed height
- `protocol_cancel`: cancel an upcoming protocol upgrade

Governance decides what may happen. Every validator must also possess the exact
approved patch bundle before its activation height. For a protocol upgrade it
needs a release that supports the new protocol instead; see
[Protocol Upgrades](/node/upgrading#protocol-upgrades) for the procedure, delays
and proposal statuses.

## Membership and Thresholds

Governance imports the configured membership contract, normally `validators`,
and snapshots members and voting weights when a proposal is created. Later
membership or power changes do not alter that proposal.

Genesis sets the thresholds and delays.

| Setting | Default | `mainnet` bundle |
| --- | ---: | ---: |
| approval threshold | 4/5 weighted power | unanimous weighted power |
| emergency threshold | unanimous weighted power | unanimous weighted power |
| proposal expiry | 7 days | 7 days |
| patch delay | 20 blocks | 20 blocks |
| emergency patch delay | 5 blocks | 5 blocks |

The bundle is a draft with one validator. A launch with the real validators sets both
thresholds to 4/5.

See [Network Parameters](/reference/network-parameters#governance) for the
protocol upgrade delays.

## Proposal Lifecycle

```mermaid
flowchart TD
  Propose["Active member submits a proposal"]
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
  Protocol["Node checks and applies the protocol change"]

  Propose --> Snapshot --> FirstVote --> Voting --> Outcome
  Outcome -->|"yes threshold reached"| Approved --> Kind
  Outcome -->|"threshold is unreachable"| Rejected
  Outcome -->|"expiry handled by a later call"| Expired
  Kind -->|"contract_call"| Execute
  Kind -->|"state_patch"| Schedule
  Kind -->|"protocol_upgrade or protocol_cancel"| Protocol
```

Contract calls execute through
`importlib.call(target_contract, target_function, kwargs)`.
Pass JSON booleans for `vote.support` and `propose_state_patch.emergency`.

## State Patch Proposal

Supply the following fields for a state patch proposal. Both `patch_id` and
`bundle_hash` must be JSON strings. Governance rejects an array of characters
before opening a vote.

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
segments are rejected. Nodes compile the replacement source and load its module
when they load the bundle, so operators see both kinds of error before voting.
A bundle whose contracts import each other in a circle is refused too.
Validators recursively sort JSON object keys in patch
values before applying them. Object key order leaves the bundle hash and state
root unchanged for those values. Arrays retain their order.

For each source change, omit `comment` or supply plain text as a JSON string.
Omission and an empty string are equivalent. The node includes the text in
the generated IR comment and rejects other types, including `null`, when
loading the bundle. Distribute the same file to every validator and retain
it for checkpoint restore.

### Fee and execution settings

Use a [`chi_cost_change` vote](/node/governance-web#chi-and-validator-limits)
to set the conversion rate and a [`reward_change` vote](/node/governance-web#reward-split-votes)
to set the fee split. The following rules apply to state patches.

- `__execution_policy` cannot be patched.
- Other keys that start with `__` belong to the node, for example the nonces
  (`__n.`). A patch can write only the fee policy, the chi minimums and the
  runtime features.
- `__evidence_policy` cannot be patched or deleted. The node maintains its
  retention target, duration-growth schedule and security checkpoints. A patch to
  `validators.config:unbonding_period_days` must use an integer from 0 through
  106750 and participates in the same automatic retention growth as a policy
  vote; it cannot reduce a previously required retention target.
- Native XIAN pool capabilities and identity are committed at genesis. [Runtime features](/node/runtime-features)

- `__fee_policy` sets the [fee mode and chi caps](/concepts/chi#chain-chi-caps).
  Submit all three fields together. Nodes reject bundles that delete the
  policy, omit a field, add an unknown field or violate the caps. The
  activation block uses the policy in force at its start. The updated
  policy governs admission, proposals, execution and simulation from the next block.
- `__chi_minimums` sets both [transaction minimums](/concepts/chi#transaction-minimums).
  Submit both positive integers together, preserving the current value of any
  field you want to keep. A smaller `bytes_per_chi` raises the size minimum.
  The node rejects deletion, unknown fields and values above the VM chi
  ceiling or 8,388,608 bytes respectively. At activation, `min_tx_chi` must
  fit the effective `max_tx_chi`. Include related cap changes in the same bundle.
  The new minimums govern transactions from the next block.

- `time_checkpoints` records drive a queue that every block reads. Nodes reject
  a bundle that sets `protocol_version`, `keeper_ready`, `queue_head`,
  `job_heights` or `job_next` to a value the next blocks cannot read, or that
  deletes only some of the three markers. At activation, a `queue_head` other
  than 0 must name a job with a height. Valid repairs to the queue stay possible.

This entry restores the genesis minimums.

```json
{"key": "__chi_minimums", "value": {"min_tx_chi": 250, "bytes_per_chi": 16}}
```

Check the sizes of signed upgrades, rotations and recoveries before raising
either minimum. The strict localnet starts with `_accounts.policy.transition_chi`
of 4,096 chi. Wallets using that budget must still cover the largest signed
transition under the proposed settings.

To change only the block cap, preserve the current fee mode and transaction
cap. This example sets the block cap to 3,000,000 chi on a paid chain with a
200,000-chi transaction cap.

```json
{"key": "__fee_policy", "value": {"tx_fee_mode": "paid_metered", "max_tx_chi": 200000, "max_block_chi": 3000000}}
```

Changing a cap leaves `__chi_minimums` and the chi price unchanged.

## Activation

During `finalize_block` at the activation height, the runtime applies a patch
only when:

- governance approved it for that height
- the local bundle exists
- the local bundle hash matches the approved hash

A validator missing the exact bundle fails closed at activation. Distribute and
verify bundles on every validator before the vote reaches approval.

New code can also close an import circle with a contract that somebody deployed
after the vote. No call could run such code. The nodes then skip the whole patch,
set its status to `rejected` and log the circle. The chain and other patches of
that height continue.

After application, governance records the block, time, block hash, and
execution hash. BDS can index the applied changes for historical inspection.
A node no longer checks or compiles a file that its chain has applied. See
[Applied state patches](/node/upgrading#applied-state-patches).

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

## Withdraw an Approved Patch

Validators cannot revoke an approval. If a patch turns out to be wrong, or no
node has a file with the approved hash, every node stops at its activation
height. Withdraw it before then with a second patch that activates earlier and
marks the first one as rejected.

```json
{"key": "governance.patches:metering_fix_1:status", "value": "rejected"}
```

A patch that activates at the same height comes too late. An emergency patch
needs at least five blocks and the emergency threshold, so check a bundle
against current state before you approve it. For example, a fee cap can be below
the chain's minimum at activation, although the file itself is valid.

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
