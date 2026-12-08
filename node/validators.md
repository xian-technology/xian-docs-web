# Becoming a Validator

Validator onboarding has two independent parts:

1. prepare and operate a node
2. register and become eligible through the on-chain `validators` contract

Starting a node does not add its key to the active validator set.

## Prepare the Node

For native Malachite, follow [Fresh Malachite Network](/node/#fresh-malachite-network)
to prepare the networking and signing keys and the validator home. Founding
validators are enrolled in the agreed genesis. Later validators use the
on-chain lifecycle below.

For a manifest-backed CometBFT network, use the CLI profile workflow.

```bash
xian keys validator generate --out-dir ./keys/validator-1

xian network join validator-1 \
  --network private-net \
  --network-manifest /path/to/accepted/manifest.json \
  --validator-key-ref ./keys/validator-1/validator_key_info.json \
  --stack-dir ../xian-stack

xian node init validator-1
xian node start validator-1
xian node health validator-1
```

Verify genesis, chain ID, image digests, peers, snapshot trust, and the
operator contact process. The current codebase has no active public testnet or
mainnet; do not treat checked-in rehearsal manifests as onboarding endpoints.

## On-Chain Lifecycle

1. Sign a direct `validators.register(...)` call with the validator account and
   supply the operator profile.
2. Escrow the registration bond.
3. Add self-bond or accept delegations when required by policy.
4. Enter `pending` status.
5. Become `active` according to the selection mode.
6. For a planned exit, call `announce_leave()` and later `leave()`.

Common statuses are `pending`, `approved`, `active`, `leaving`, `left`,
`removed`, and `withdrawn`. Jailing is a separate flag.

Validator records include the consensus key, reward key, requested/active
power, commission, profile metadata, registration bond, self-bond, delegation,
pending unbonds, and jail/slash/evidence information.

`pending_slash_count` reports unfinished penalty jobs. While it is positive,
stake changes, registration, exit, unjailing and every unbond claim associated
with that validator are held. Monitor the returned penalty `job_id` through
`validator_penalties.get_pending_slash_job(job_id)` and reconcile its final
payment when the job completes. See [Slashing and Evidence](/node/staking#slashing-and-evidence).

Registration requires `ctx.caller == ctx.signer`. The registering account is
the 64-character lowercase-hex staking identity. Set `reward_key` separately
to send rewards to a different address.

On an Ed25519 network the staking identity is also the consensus public key.
On an ML-DSA-65 network supply the dedicated public key as 3,904 lowercase hex
characters and its proof of possession. The key signs the UTF-8 message
`xian-validator-key-v1\n<chain_id>\n<account>\n<public_key_hex>`, where each
`\n` is one line feed. The proof uses pure ML-DSA-65 with an empty context.
Each member's binding is immutable. Use a successor member and the normal
validator-set transition for a new consensus key. Retain historical
associations for evidence referring to earlier heights.

Malformed identities are excluded from consensus updates. An empty or entirely
invalid desired set does not erase the last effective nonempty validator set,
and neither does a set with an invalid power or a total power above CometBFT's
`MaxTotalVotingPower` (`MaxInt64 / 8`). Operators must correct the on-chain
membership rather than treating these cases as successful removals. The effective consensus baseline is
persisted in application state so later updates remain consistent after restart
or snapshot restore.

## Selection Modes

| Mode | Admission |
| --- | --- |
| `manual` | an approved `add_member` vote activates the validator |
| `auto_top_n` | eligible candidates are ranked and selected by total bonded stake |
| `hybrid` | governance approval is required before stake-ranked selection |

Auto/hybrid selection excludes jailed validators, enforces bond and
activation-delay gates, ranks by total bond, and applies configured churn and
replacement-margin limits. An active validator that announces leave remains
eligible during its leave delay; the announcement does not guarantee its seat.

The live selection pool holds at most 64 accounts in total, counting active
validators and registered candidates together. Registration is refused while
the pool is full; completing an exit or withdrawing a pending registration
frees a slot. Jailing or moving an account between active and candidate status
does not free a slot. The policy's `max_validators` cannot exceed 64. This bound
keeps automatic selection and deciding governance votes within the default
transaction chi limit.

In `manual` mode an `add_member` proposal records the candidate's requested
power when the proposal is created; activation uses that power even if the
candidate edits its registration while the vote is open. Change it later with
`set_member_power`.

The active set is never empty. The last active validator cannot leave, and
governance cannot remove or jail it; a governance-requested rebalance that
would select nobody is rejected, while epoch and evidence-triggered rebalances
that would select nobody keep the current set. Evidence still slashes the last
active validator but does not jail it.

## Liveness and Activation Limits

Both engines require more than two-thirds of voting power to commit a block.
Malachite verifies duplicate-vote evidence that a proposer observed and
included. Automatic downtime jailing and light-client attack evidence belong
to the CometBFT workflow. On Malachite, monitor prolonged downtime and handle
removals through governance while quorum remains available.

**Newcomer power cap.** In `auto_top_n` and `hybrid` mode a rebalance admits
newcomers (into empty seats and as replacements, within
`max_active_set_churn`) only while their combined power stays within
`max_new_power_bps` of the new set's power. Even if every newcomer of a
rebalance never comes online, the incumbents keep the rest of the power. With
equal power and the 20% cap, a set of fewer than four validators therefore does
not grow automatically; governance grows it with `add_member`, which the cap
does not limit. While a set has fewer than four validators each newcomer holds
a third or more of the power, so one that never signs halts the chain: approve
only candidates whose node is already synced with the registered consensus
key.

**CometBFT downtime jailing.** Every block, FinalizeBlock reads the votes of the
decided last commit (part of the agreed block, so every node sees the same
votes). When an active validator's signature is absent, or a missed-block
count is open, the unmetered system transaction
`validators.record_liveness(absent)` counts consecutive misses per validator
(a signature or a nil vote resets the count; `missed_blocks` in the
validator record). At `downtime_jail_blocks` consecutive misses the validator
is jailed through the evidence penalty path with infraction `DOWNTIME`,
slashed by `downtime_slash_bps`, and its power drops at the next block. Nobody
is jailed while more than a third of the active power is absent at once (a
partition, not one validator's downtime), and never the last active
validator.

A validator jailed for downtime lifts the jail itself with `unjail()` once
`downtime_unjail_cooldown_hours` have passed since the jail. Downtime is not
malicious, so the validator's minimum stake must hold, and if a seat is free it re-enters the
active set at once (in every selection mode, `manual` included) with its
requested power (`manual`) or its selection power (automatic modes) and a
fresh missed-block count. The re-entry counts against the same
`max_new_power_bps` budget as the epoch's rebalance newcomers: when the
newcomers admitted in the current selection epoch (rebalance interval) would
then exceed the cap, `unjail()` is refused ("retry next epoch") and the
validator stays jailed until it calls again in a later epoch. Without a free
seat the jail is lifted and the validator waits as an approved candidate.
Evidence and governance jails keep their path: governance lifts them, and the
validator returns as an approved candidate (re-added by `add_member` in
`manual` mode, re-selected by the next rebalance otherwise). A governance `jail_member` cannot use the reason `downtime`, which marks a
runtime downtime jail.

If the account has already withdrawn, left, or been removed, self-unjailing
only clears its downtime jail. It must register again and escrow the
registration bond before becoming a candidate or re-entering the active set.

With equal power and the 20% cap a validator re-enters directly only into a
set of at least four active validators (its 10 of 50 power is the cap); in a
smaller set `unjail()` keeps refusing, and governance lifts the jail with
`unjail_member` and re-adds the validator with `add_member` (governance is
not capped).

If validators holding a third or more of the power stop at once, no block
commits and no transaction can repair the set. Use the procedure for your
engine. [CometBFT halt recovery](/node/validator-operations-runbook#halt-recovery)
and [Malachite validator recovery](/node/recovery-plans#malachite-validator-signing-and-recovery)
describe the available operations.

`add_member`, `remove_member` and `jail_member` proposals are re-checked when
they finalize. A proposal whose target is no longer eligible (a jailed
candidate, an already removed or jailed member, or the last active validator)
is finalized as `rejected` without side effects.

## Voting Power

| Mode | Active power |
| --- | --- |
| `equal` | fixed equal power |
| `requested` | validator's requested power |
| `stake_weighted` | integer total bonded stake, minimum 1, clamped to `10^12` |

A single validator's power is at most `10^12` (`MAX_VALIDATOR_POWER`):
registration, `update_registration`, genesis powers and `set_member_power`
reject larger values. Every power change also keeps the active total within
CometBFT's `MaxTotalVotingPower` (`MaxInt64 / 8`), so no selection produces a
validator update that consensus would reject.

The checked-in local/dev/test bundles use manual selection and equal power. The
draft `xian-mainnet-1` rehearsal bundle starts in `manual` selection with at
most 13 active validators, equal power, a minimum self bond of 100,000 XIAN
and a minimum total bond of 500,000 XIAN (required for `add_member`), a
720-block rebalance interval and a one-epoch activation delay for a later
switch to automatic selection, and a churn limit of one newcomer per
rebalance. Newcomers add at most 20% of the power per rebalance
(`max_new_power_bps` 2000), a validator is jailed after 500 consecutive
missed blocks (`downtime_jail_blocks`; about 40 minutes at the idle 5 s block
interval, less under load), downtime is not slashed (`downtime_slash_bps` 0)
and a downtime jail can be lifted after 24 hours
(`downtime_unjail_cooldown_hours`). These values remain launch inputs until
an accepted operator manifest is published.

## Governance and Overrides

The `validators` contract governs membership, jailing, slashing, power, fees,
reward parameters, and validator policy. Only active validators vote, using
snapshotted voting power.

In non-manual modes, selected membership overrides depend on
`manual_override_enabled`; evidence slashing remains available regardless.
See [Protocol Governance](/node/protocol-governance) for the proposal model.

## Planned Exit

`announce_leave()` starts the leave delay. `leave()` removes the validator,
refunds the registration bond, and converts the self bond into a pending
unbond. Delegations stay in the validator's pool (earning nothing) until each
delegator undelegates; their unbonding clock starts at the exit. Stake becomes
claimable only after the configured unbonding period.

Use [Staking Mechanics](/node/staking) for value flows and the
[CometBFT Validator Operations Runbook](/node/validator-operations-runbook)
for the CometBFT operations checklist.
