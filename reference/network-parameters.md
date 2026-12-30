# Network Parameters

Genesis sets these values. The two columns show the `mainnet` and `local`
bundles in [`xian-configs`](https://github.com/xian-technology/xian-configs).
Validators can change most of them, so read the live value from a node before
you rely on it.

## Identity

Read the chain ID from a node. Every signed transaction contains it.

```bash
curl -s "$XIAN_NODE_URL/status"
```

The chain ID is in `result.node_info.network`.

## Fees and Limits

| Parameter | Value | Read it | Change it |
| --- | ---: | --- | --- |
| Chi per XIAN | 500 | `/get/chi_cost.S:value` | `chi_cost_change` vote |
| Fee mode | `paid_metered` | `/get/__fee_policy` | state patch |
| Chi per transaction, at most | 200,000 | `/get/__fee_policy` | state patch |
| Chi per block, at most | 3,000,000 | `/get/__fee_policy` | state patch |
| Chi per transaction, at least | 250 | `/get/__chi_minimums` | state patch |
| Signed bytes per chi | 16 | `/get/__chi_minimums` | state patch |
| Fee split: validators, burn, foundation, developers | 70%, 0%, 0%, 30% | `/get/rewards.S:value` | `reward_change` vote |

Both bundles use the same values. See [Chi and Metering](/concepts/chi).

## Blocks and Transactions

| Parameter | Value |
| --- | ---: |
| Target time between blocks | 1 second |
| Block size, at most | 8 MiB |
| Transaction size, at most | 4 MiB |
| Transactions per block, at most | 8,192 |
| Largest nonce step | 1,024 |
| Time a pending transaction waits, at most | 300 seconds |
| Contract source, at most | 128 KiB |

These limits belong to the node release and the VM. See
[Time and Block Policy](/concepts/time-and-blocks) and
[Transaction Lifecycle](/concepts/transaction-lifecycle).

## Validators

| Policy field | `mainnet` | `local` |
| --- | ---: | ---: |
| Registration bond | 100,000 XIAN | 100,000 XIAN |
| `selection_mode` | `manual` | `manual` |
| `max_validators` | 13 | 5 |
| `power_mode` | `equal` | `equal` |
| `rebalance_interval` | 720 blocks | 1 block |
| `activation_delay_epochs` | 1 | 0 |
| `unbonding_period_days` | 14 | 7 |
| `min_self_bond` | 100,000 XIAN | 0 |
| `min_total_bond` | 500,000 XIAN | 0 |
| `max_commission_bps` | 2,000 (20%) | 10,000 (100%) |
| `max_active_set_churn` | 1 | 1 |
| `min_bond_margin_bps` | 500 (5%) | 0 |
| `max_new_power_bps` | 2,000 (20%) | 2,000 (20%) |
| `duplicate_vote_slash_bps` | 500 (5%) and jail | 500 (5%) and jail |
| `slash_destination` | `dao` | `dao` |

Fixed in the contract: seven days for a network vote, 4/5 of the voting weight
to approve, seven days between `announce_leave` and `leave`, and 64 places for
active validators and candidates together.

Read the policy with `/validators_policy`. An `update_policy` vote changes it and
a `change_registration_fee` vote changes the registration bond. This payment becomes the
first self-bond of the validator, so it counts for both minimum bonds. See [Staking Mechanics](/node/staking#policy).

## Governance

These values belong to the `governance` contract.

| Setting | `mainnet` | `local` |
| --- | ---: | ---: |
| Approval threshold | all voting weight | 4/5 |
| Emergency threshold | all voting weight | all voting weight |
| Proposal expiry | 7 days | 7 days |
| State patch delay | 20 blocks | 20 blocks |
| Emergency patch delay | 5 blocks | 5 blocks |
| Protocol upgrade delay | 1,209,600 blocks (about 14 days) | 40 blocks |
| Emergency upgrade delay | 86,400 blocks (about 1 day) | 20 blocks |
| Shortest notice the node accepts for an upgrade | 10,000 blocks | 20 blocks |
| Last moment to cancel an upgrade | 1,000 blocks before | 5 blocks before |

The `mainnet` bundle is a draft with one validator, so both of its thresholds are all
voting weight. For a launch, `scripts/launch_people.py` in `xian-configs` puts in the
real validators and sets both thresholds to 4/5.

## Products in Genesis

| Setting | `mainnet` | `local` |
| --- | ---: | ---: |
| Price of a name per period | 500 XIAN | 500 XIAN |
| Price of a name forever | 10,000 XIAN | 10,000 XIAN |
| Period of a name | 365 days | 365 days |
| Name registration | opened by the manager | open |
| Swap fee of the DEX | 0.3% | 0.3% |
| Wait after unlocking DAO voting tokens | 3 days | 3 days |

No account can change the wait for DAO voting tokens after genesis. Only a
[state patch](/node/protocol-governance) that the validators approve could. The manager of
the [nameservice](/products/nameservice) sets the price and the period.

## Execution

The [execution policy](/node/upgrading#execution-policy) names the protocol
number and the revision of the VM, gas schedule, compiler and state root. Read
it with `/get/__execution_policy` or `/protocol_status`.

## Related Pages

- [System Contracts](/reference/system-contracts)
- [Chi Cost Table](/reference/chi-costs)
- [Network Governance](/concepts/governance)
