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

Verify the agreed genesis, image digest, private peers, and independent
recovery source before starting. Exchange the peer ID and TLS pin with
operators before connecting. Use a separate key for consensus. On a
certified validator change, each node checks the scheduled set against
its own keys and peer pins. [Resolve key conflicts](/node/#fresh-malachite-network)
without resetting signing history.

If genesis contains a `validators.__consensus__` baseline, its member
powers must match the initial roster. Strict bundles map member accounts
to ML-DSA-65 public keys in `genesis_consensus_keys`. Confirm that all
operators derive the same roster, voting powers and genesis digest.

If the governance console reports conflicting membership data during a
roster change, refresh after the next block. Check active and pending
sets against a common committed height before submitting another vote.

## On-Chain Lifecycle

1. Read `validators.registration_fee` and the current `/validators_policy`.
   Fund the account for the registration payment and transaction fees.
2. Call `currency.approve` with `to="validators"` and the exact registration
   amount. Wait for a successful receipt.
3. Call `validators.register(...)` directly from the validator account.
   Include the operator profile and required consensus proof. Registration
   pulls the payment with `currency.transfer_from`, books it as self-bond and sets the
   status to `pending`.
4. Check `/validators_validator/<account>` and add self-bond or accept
   delegations as required by policy. The registration payment counts already. On
   `mainnet` 400,000 XIAN are missing then. [Keep a margin](/node/staking#the-stake-of-a-validator).
5. Confirm activation through `/validators_active` after selection.
6. For a planned exit, call `announce_leave()` and later `leave()`.

Common statuses are `pending`, `approved`, `active`, `leaving`, `left`,
`removed`, and `withdrawn`. Jailing is a separate flag.

Validator records include the consensus key, reward key, requested/active
power, commission, profile metadata, self-bond, locked bonus, delegation,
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

To generate a local ML-DSA-65 seed for a new validator and produce the
registration proof, run these commands on the signing host.

```bash
xian keys validator generate --validator-key-type ml_dsa_65 --out-dir ./private
xian keys validator prove --key-file ./private/validator.key \
  --chain-id "$CHAIN_ID" --account "$ACCOUNT"
```

If you already generated a local ML-DSA-65 seed, run only the second
command with its path. Keep the 0600 seed file on the signing host. Pass
the returned `consensus_public_key` and `consensus_proof` to
`validators.register`. For remote signing, follow the
[signer enrollment guide](/node/recovery-plans#malachite-validator-signing-and-recovery).

Each member's binding is immutable. Use a successor member and the normal
validator-set transition for a new consensus key. Retain historical
associations for evidence referring to earlier heights.

Malformed identities are excluded from consensus updates. An empty or entirely
invalid desired set does not erase the last effective nonempty validator set,
and neither does a set with an invalid power or a total power above the
application limit of `MaxInt64 / 8`. Operators must correct the on-chain
membership. The effective consensus baseline persists in application state so
later updates remain consistent after restart or snapshot restore.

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
`set_member_power`. Check the proposal's `member_power` before voting.

The active set is never empty. The last active validator cannot leave, and
governance cannot remove or jail it; a governance-requested rebalance that
would select nobody is rejected, while epoch and evidence-triggered rebalances
that would select nobody keep the current set. Evidence still slashes the last
active validator but does not jail it.

## Liveness and Activation Limits

Committing a block requires strictly more than two thirds of voting power.
Malachite verifies duplicate-vote evidence included in a proposal. Monitor
prolonged downtime and use governance for removals while quorum is available.

Downtime does not trigger automatic jailing or slashing. With five equal
validators, all five can sign and any four of those votes can form a valid
commit. The omitted signer can be healthy. Investigate
[local signing alerts](/node/managing#signing-alerts) alongside independent
peer observations before proposing a membership change. A missing signature
alone cannot establish fault.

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

**Smallest set that can replace a lost validator.** A `remove_member` vote needs
four fifths of the voting power, and the missing validator counts too. With four
equal validators the chain goes on when one is lost, but the other three hold only
75% and cannot vote it out. Run at least five.

Long outages that take the available voting power below quorum halt block
production and prevent governance transactions from executing. Follow the
[validator recovery runbook](/node/validator-operations-runbook#halt-recovery).

`add_member`, `remove_member`, `jail_member` and `set_member_power` proposals
are re-checked when they finalize. An ineligible target causes the proposal
to finish as `rejected`. A pending power change cannot restore power to an
inactive validator.

Active members and waiting candidates share 64 slots. `remove_member` can also
remove a candidate, for example when registrations that will never validate
fill the slots. Its registration payment becomes a pending unbond, and it may register
again.

## Voting Power

| Mode | Active power |
| --- | --- |
| `equal` | fixed equal power |
| `requested` | validator's requested power |
| `stake_weighted` | integer total bonded stake, minimum 1, clamped to `10^12` |

A single validator's power is at most `10^12` (`MAX_VALIDATOR_POWER`):
registration, `update_registration`, genesis powers and `set_member_power`
reject larger values. Every power change also keeps the active total within
the application limit of `MaxInt64 / 8`, so no selection produces a
validator update that consensus would reject.

The `local` and `mainnet` bundles start in `manual` selection. The `mainnet`
bundle requires a minimum self bond of 100,000 XIAN and a minimum total bond of
500,000 XIAN for `add_member`. In every selection mode, active validators
must preserve both minimums when [withdrawing their own stake](/node/staking#policy).
For a later switch to automatic selection,
it configures at most 13 active validators, equal power, a 720-block rebalance
interval, a one-epoch activation delay and a churn limit of one newcomer per
rebalance. Newcomers add at most 20% of the power per rebalance
(`max_new_power_bps` 2000). [Network Parameters](/reference/network-parameters#validators)
lists every value.

## Governance and Overrides

The `validators` contract governs membership, jailing, slashing, power, fees,
reward parameters, and validator policy. The active set and voting power at
proposal creation determine who can vote on that proposal and with what weight.

In automatic selection modes, `remove_member`, `jail_member`, `unjail_member`
and `set_member_power` require `manual_override_enabled`. Only manual and hybrid
selection allow `add_member`. The contract checks these rules when the
proposal opens and again when it reaches the approval threshold. If current
policy forbids the action, the proposal finishes as `rejected`. Evidence
slashing remains available regardless.
See [Protocol Governance](/node/protocol-governance) for the proposal model.

## Planned Exit

`announce_leave()` starts the leave delay. `leave()` removes the validator
and converts its whole self-bond, with the registration payment, into a pending
unbond. Delegations stay in the validator's pool (earning nothing) until each
delegator undelegates; their unbonding clock starts at the exit. Stake becomes
claimable only after the configured unbonding period.

## Bonus of the First Validators

Genesis can give up to five first validators a bonus of 500,000 XIAN each. It comes out of
the network treasury and is their first self-bond, so they can start without XIAN
of their own.

- The bonus counts like any own stake, for the minimum stake and for rewards.
- It is locked for 365 days after genesis. Until then `unbond_self` refuses to touch it.
  Own stake above it stays free.
- A validator that leaves or is voted out before that date loses the bonus. It goes
  back to the treasury `dao`. The rest of its stake becomes a normal unbond.
  The day of `leave()` counts, not the day of the announcement.
- A penalty takes its share of the bonus too.
- Being jailed or falling below the minimum stake does not end the bonus.
- After the date it is ordinary stake of the validator, which can unbond it and
  receives it 14 days later.

`get_validator` returns what is locked now as `locked_bonus` and the date as
`locked_bonus_until`. For a validator without a bonus they are `0` and `None`.

Use [Staking Mechanics](/node/staking) for value flows and the
[Validator Operations Runbook](/node/validator-operations-runbook) for
operator checks.
