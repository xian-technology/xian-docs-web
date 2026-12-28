# Network Governance

The active validators decide about the network. They vote on-chain, weighted by
voting power. Two contracts carry out what they approve.

| Contract | Decides |
| --- | --- |
| `validators` | who validates, fees, rewards and treasury payments |
| `governance` | contract calls, corrections of state, new protocol versions |

Holders who delegate do not vote. They can move their stake to another
validator. A [DAO](/products/dao) that users create decides about its own funds
and has no say over the network.

## Votes in `validators`

`propose_vote(type_of_vote, arg)` opens a vote and counts as the proposer's yes.
`vote(proposal_id, "yes" | "no")` adds a vote.

| Vote type | Effect |
| --- | --- |
| `add_member`, `remove_member` | admit or remove a validator |
| `jail_member`, `unjail_member`, `slash_member` | punish or restore a validator |
| `set_member_power` | set voting power, only in `requested` power mode |
| `update_policy` | change the [validator policy](/reference/network-parameters#validators) |
| `change_registration_fee` | change the registration payment, which is the first self-bond |
| `chi_cost_change` | change how much chi one XIAN buys |
| `reward_change` | change the fee split |
| `dao_payout` | pay from the network treasury |
| `topic_vote` | record a decision without an on-chain effect |
| `change_types` | change which of these types are allowed |

- 4/5 of the voting weight must approve, and a vote ends after seven days.
- Voters and weights are fixed when the vote opens. Later changes to the
  validator set do not affect it.
- An approved vote takes effect in the transaction that reaches the threshold.
  A `dao_payout` only starts a waiting period then.

### Payouts from the treasury

An approved `dao_payout` can run after seven days, so that a mistake or stolen
keys can be noticed. After that, anyone can start it with
`dao.pay(proposal_id)`. A payout that the treasury can't cover keeps waiting.
The seven days start with the block after the approval, so a chain that stood
still in between doesn't shorten them.

Until it has run, the validators of that vote can stop it with
`dao.cancel_payout(proposal_id)`. It takes as much voting power as rejecting the
vote would have: two of five equal validators. A validator who voted for the payout can
cancel it too, and so can one who has been removed since.
`dao.get_payout(proposal_id)` shows amount, recipient, date and status.

## Proposals in `governance`

| Kind | Effect |
| --- | --- |
| `contract_call` | calls a contract as `governance`, for example to change the logo of XIAN |
| `state_patch` | writes agreed values to the state at a set height, for example new chi limits |
| `protocol_upgrade` | switches the execution rules at a set height |
| `protocol_cancel` | cancels an upgrade that has not started |

State patches and upgrades need preparation on every validator. Follow
[Protocol Governance](/node/protocol-governance) and
[Protocol Upgrades](/node/upgrading#protocol-upgrades).

## What No Contract Call Can Change

- the supply of XIAN
- the rules of a contract that has no function for it
- the wait for unlocked [DAO voting tokens](/products/dao#who-votes)

A public state patch that the validators approve can still write these values.
It exists to repair errors. A transaction or block that is final stays final.

## Take Part

- **Validators** use the [governance console](/node/governance-web) or call the
  contracts with an SDK.
- **Everyone** can read proposals and votes in the console, or with
  `/validators_open_votes_page/limit=10` and `/validators_vote/<id>`.

## Related Pages

- [Becoming a Validator](/node/validators)
- [Network Parameters](/reference/network-parameters)
- [System Contracts](/reference/system-contracts)
