# Staking Mechanics

The on-chain `validators` contract owns registration, self-bonding,
delegation, unbonding, commission, membership, and slashing. `rewards` defines
the global fee split; the runtime uses validator state to distribute the
validator portion.

To stake with a validator from a wallet, see [Stake your XIAN](/concepts/stake-xian).

## The Stake of a Validator

A validator has one stake with two parts:

- the **self-bond**, its own XIAN. The registration payment is the first part of it
- the **delegations** of others

On `mainnet` a registration costs 100,000 XIAN. To become active, a validator needs a
stake of 500,000 XIAN in total, of which at least 100,000 are its own. So 400,000 more
after the registration are enough, own or delegated.

::: tip Keep a margin
Every delegator can withdraw at any time. If that takes an active validator below
500,000 XIAN, it goes back to the approved list and needs a new vote. With 500,000 XIAN
of its own, no withdrawal of a delegator can do that. A penalty of 5% still can.
:::

The registration payment stays staked while the validator is registered. To take it out,
leave or unregister.

Delegations form one pool per validator: `total_delegated` tokens owned by
`total_shares` shares. A delegator holds shares; `get_delegation` reports
their current value as `amount`. A slash lowers the pool's tokens, so every
delegation loses the same fraction without any per-delegator work.

On a clean leave, governed removal, or candidate withdrawal, the whole self-bond with
the registration payment becomes a pending unbond of the validator account.
A [bonus](/node/validators#bonus-of-the-first-validators) in its first year is the exception.
Delegations stay in the exited validator's pool, which earns nothing. Each
delegator undelegates when it chooses. Once that exit's time anchor is finalized,
a later withdrawal uses its recorded exit window, including time already served;
it can be immediately claimable if that window has passed. The displayed
`left_at` remains the exit execution timestamp, not this successor anchor.

## Main Functions

| Function | Purpose |
| --- | --- |
| `register(...)` | create a pending candidate, with the registration payment as first self-bond |
| `update_registration(...)` | update candidate power/profile fields |
| `update_profile(...)` | update active/approved reward and metadata fields |
| `bond_self(amount)` | add validator self-bond |
| `unbond_self(amount)` | create a pending self-unbond |
| `delegate(validator, amount, reward_key=None)` | delegate stake (buys pool shares) |
| `undelegate(validator, amount)` | burn the shares worth `amount` and create a pending delegation unbond |
| `claim_rewards(validator)` | pay the pending delegator reward to the reward key |
| `claim_unbond(unbond_id)` | claim an unlocked unbond |
| `get_delegation(delegator, validator)` | value, shares, pending reward and reward key |
| `get_pending_rewards(delegator, validator)` | what `claim_rewards` would pay |
| `announce_leave()` / `leave()` | planned validator exit |
| `unregister()` | withdraw an inactive candidate |

Approve the intended amount on `currency` for the `validators` contract
before calling `bond_self` or `delegate`. Both pull funds with `transfer_from`.
Validators use `bond_self` for their own stake. A jailed validator cannot
accept delegations. [Downtime alerts](/node/managing#signing-alerts) have no
automatic effect on stake or validator status.

## Rewards and Commission

The default split applies to paid execution, including the transaction
minimum. The [unused-chi charge](/concepts/chi#unused-chi-charge) is burned
separately.

| Recipient bucket | Default share |
| --- | ---: |
| validators | 70% |
| burn | 0% |
| foundation | 0% |
| contract developers | 30% |

The on-chain value is ordered as `[validators, burn, foundation, developers]`.
The ratios must be non-negative and sum to one. Active validators can
change them through a `reward_change` vote. See [Rewards and rounding](/concepts/chi#rewards-and-rounding)
for payout validation and rounding.

Developer rewards are attributed across the contracts used by a transaction,
weighted by their own execution cost. For example, when A calls B and B calls C,
the work done by C counts only toward C’s share.
If a contract has no claimable developer or
uses the system developer identity, that contract's developer amount returns to
the validator reward bucket rather than going to the foundation.

A failed transaction's fee is split the same way, except that the whole
developer share returns to the validator reward bucket: a failed call earns no
developer reward. When the sender cannot cover the failure fee, the split
applies to the balance it was charged.

The runtime first divides the validator reward bucket by active voting power.
For each validator:

1. commission (capped at the policy's `max_commission_bps`) goes to the
   validator reward key
2. of the remainder, the self-bond's part also goes to the reward key, and the
   delegations' part to the validator's delegation pool
3. the pool's tokens are credited to the `validators` contract
   (`reward_pool[validator]`), and `reward_per_share[validator]` grows by
   their amount per share

If a validator has no bonded stake, its validator share goes to its reward key.

Delegators are paid lazily: a delegation's pending reward is its shares times
the growth of `reward_per_share` since its last change. `delegate`,
`undelegate` and `claim_rewards` pay it out to the delegation's reward key
(event `DelegatorRewardClaimed`). Each transaction's reward work and receipt
grow with the number of active validators, never with the number of
delegators: a receipt has one `validator_reward` and at most one
`delegator_pool_reward` record per active validator. All amounts are rounded
down at 30 decimal places, so the pool never owes more than it holds; the
rounding dust stays in the pool.

## Unbonding

An unbond record stores owner, validator, amount, kind, creation block/time,
the captured unbonding period, unlock time, reason, and claimed state. Later
policy changes do not shorten the captured period. A positive unbonding period starts from a time anchor set automatically in a later finalized
block, rather than the request block's potentially stale post-idle timestamp.
Until that anchor is set, `unlock_at` is `null` and `claim_unbond` fails with
`Unbond time anchor pending.` Do not calculate a replacement unlock from
`created_at` or a local clock. Automatic anchor processing is bounded, so queued
records can require additional blocks before an unlock time appears. A zero-day
policy intentionally makes the unbond immediately eligible at chain `now`.

Only its owner can claim after an unlock time exists and `now >= unlock_at`,
once its validator has no pending penalty jobs. A pending penalty holds every
unbond claim for that validator, including records whose creation height makes
them ineligible for that penalty. Those earlier records keep their amounts.

`next_unbond_unlock_at` is also nullable: a positive `pending_unbond_count` with
no next unlock means records are waiting for a time anchor. A non-null next
unlock describes the earliest dated record, not every pending record. Check
each record's own `unlock_at` before claiming.

The `mainnet` bundle uses a 14-day unbonding period and the `local` bundle
7 days. Read `/validators_policy` for the value active on a chain.

`unbonding_period_days` must be an integer from 0 through 106750. The upper
bound keeps the period plus one retention day within the supported duration range.

Active validators also have a fixed leave-announcement delay before `leave()`.
An announcement preserves active eligibility during that delay; ordinary stake
ranking, jail and minimum-bond rules can still remove a validator from selection.
After leave, removal, or withdrawal, stake follows the normal unbonding clock.

## Slashing and Evidence

Governance can slash a validator. The runtime can also apply verified duplicate-vote
evidence included in a committed Malachite block.

Genesis gives evidence a time window of at least the unbonding period plus
one day. A 14-day unbonding period therefore keeps at least 15 days of evidence.

A vote that raises the unbonding period also raises this window. The window grows
with chain time, so evidence that has expired does not become valid again. A vote
that lowers the period leaves the window and existing unbonds as they are.

The block-age limit grows when needed to cover the same time span after a long
idle period. Read the effective limits with
[`/evidence_policy`](/api/#current-state-queries).

Malachite expires evidence after both its block age and its time age exceed
their limits. A block-count pruning setting is therefore not a substitute for
the committed time window. Certified snapshots must retain the historical
validator context and security checkpoints needed for the live evidence
window. See [Bootstrap and Snapshots](/node/configuration#bootstrap-and-snapshots).

Slashable value can include self-bond, the delegation pool, and pending
unbonds created at or after the infraction height. This prevents a validator or
delegator from escaping a known earlier infraction by unbonding. Rewards a
delegator already earned stay claimable. A fully slashed pool refuses new
delegations; its holders leave with
`undelegate(validator, 0)`.

The genesis bundles apply these defaults:

| Evidence | Slash | Jail |
| --- | ---: | --- |
| duplicate vote | 500 bps | yes |

Evidence IDs are deduplicated. Slashed value is sent to the configured
`slash_destination`.

Penalties that include pending unbonds progress across blocks through the
canonical `validator_penalties` coordinator. The configured evidence jail
takes effect immediately, except for the last active validator. Stake changes,
registration, exits, unjailing, and unbond claims for the affected validator
wait until its pending jobs finish; earned reward claims remain available.
Live-only penalties complete synchronously.

The runtime advances one shared maximum of 32 work units per block. Collection
and debit passes each visit pending records in creation order. The live
self-bond and delegation-pool debit commits as one work unit. Progress is part
of chain state, so a restart resumes the stored cursor. Final payment and
completion commit together, and later jobs compound the earlier results.

An asynchronous penalty result identifies its `job_id`.
`validator_penalties.get_pending_slash_job(job_id)` reports its phase, cursor,
allocated slash escrow, and final `slash_amount`. A validator record exposes
`pending_slash_count`. Operators should wait for a completed job before
reconciling its final payment or retrying a held withdrawal.

Slash debits use cumulative proportional rounding in deterministic participant
order. Successive cumulative targets preserve the total slash without making
any participant's bonded or unbonding balance negative. A penalty that rounds
to zero records no token transfer.

## Policy

Governance can update:

- selection and power modes
- active-set size, rebalance interval, and activation delay
- minimum self/total bond and maximum commission
- churn and replacement margin
- unbonding period
- manual override posture
- slash destination and evidence penalties

In manual mode the contract checks seat availability, pending penalties
and both bond floors when an admission vote opens and again at approval.
A policy change must accommodate the current roster. Equal power gives
each validator weight 10. Only `requested` mode permits a power vote.
Stake-weighted power changes with the live bond.

In all three selection modes, an active validator can withdraw its own stake
down to the minimums. After the withdrawal, its own stake must still meet
`min_self_bond` and its own plus delegated stake must meet `min_total_bond`.
This also applies to the last validator and to validators waiting to leave.
A rejected withdrawal creates no pending unbond.

Delegators remain free to withdraw. In manual mode, a delegator withdrawal
or penalty that leaves a member short moves it to the
approved candidate list. Restore the bond and obtain a new admission vote.
The last member stays active to preserve governance. If `get_validator`
reports `meets_min_bonds` as false, top it up or admit a funded replacement
in one vote, even when the cap is one.

Automatic selection checks the minimums at rebalance. If an epoch or evidence
rebalance would leave no validators, the current set stays active. The churn
limit counts newcomers filling empty seats and those replacing incumbents.

The `mainnet` bundle starts in `manual` mode with `min_self_bond = 100000` and
`min_total_bond = 500000`. Moving to `hybrid` or `auto_top_n` is one
`update_policy` vote; its finalization rebalances at once, so validators that
should stay must meet the minimum bond first (a switch that would leave no
active validator cannot finalize). Switch only with a full set of bonded
validators: empty seats are filled one per rebalance without any stake
comparison, while a full set only admits newcomers that outbond an incumbent
by the replacement margin.

Policy changes affect validator economics and membership safety. Rehearse them
on a private network and verify the resulting active set and reward routing.

## Related Pages

- [Becoming a Validator](/node/validators)
- [Validator Operations Runbook](/node/validator-operations-runbook)
- [Protocol Governance](/node/protocol-governance)
