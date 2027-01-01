# Chi and Metering

Chi measures execution work. On a paid network, the sender pays in XIAN.
At the default **500 chi per XIAN**, a charge of 250 chi costs 0.5 XIAN.
The actual fee depends on execution, signed size and the budget you supply.

## Accounting

The transaction specifies a limit (`chi_supplied`). The node rejects a
budget below either [minimum](#transaction-minimums) or above the
[transaction cap](#chain-chi-caps). For a call within budget, the higher
of the execution cost and the minimum sets the metered amount.

```text
execution_chi = raw_meter_cost // 1000 + 5
minimum = max(min_tx_chi, ceil(signed_wire_bytes / bytes_per_chi))
used = max(execution_chi, minimum)
```

The VM base of 5 chi counts toward the limit. In paid mode the receipt
includes a [charge for unused chi](#unused-chi-charge).

| Call | Supplied | Used after minimums | Receipt `chi_used` | Fee at 500 chi/XIAN |
| --- | ---: | ---: | ---: | ---: |
| Small call at the minimum | 250 | 250 | 250 | 0.5 XIAN |
| Transfer | 483 | 481 | 482 | 0.964 XIAN |
| Private payment | 43,800 | 43,458 | 43,629 | 87.258 XIAN |

Actual costs vary with state and transaction size. [Simulate ordinary calls](/api/dry-runs) against the
target state. Choose a [private payment budget](/reference/chi-costs#native-private-payments)
locally to keep the record on your device.

### Reservation and failure

In paid mode, CheckTx checks whether the sender can cover
`chi_supplied / chi_rate`. Execution reserves that amount at the entry rate
before the contract can spend the remaining balance. For example, a sender
with 2 XIAN can cover a 1,000-chi limit at 500 chi/XIAN. A transfer of
1 XIAN then fails because the reservation leaves no spendable balance.

An admission rejection consumes no nonce or fee. A committed failure
consumes its nonce and rolls back contract writes and events. Minimums and
the unused-chi charge apply even if a contract cannot be loaded. Running out
of chi consumes the whole budget. A host failure such as a storage error
halts the node.

If the balance can no longer cover the failure fee at execution, the node
debits up to the remaining balance. The receipt still shows the full charge
in `chi_used`, so the balance in its `state` tells what was paid. A negative
or nonnumeric balance pays nothing and remains unchanged. A nonnumeric
balance produces `Sender balance is not a number.`

### Rewards and rounding

The [governed reward split](/node/staking#rewards-and-commission) applies to
paid work up to `used`, including the minimum. The unused-chi charge is
burned separately. On failure, validators receive the developer share.
Receipts report payouts in `rewards` and `reward_records`.

The runtime uses 30 fractional digits and truncates toward zero.
Proportional splits use `amount × weight ÷ total weight` with one truncation.
The last participant receives the remainder. The foundation share rounds
down to eight places. For a developer shared by several contracts, the VM
accumulates shares in contract-name order and records each increase in
the cumulative credit.

The governed burn share, rounding dust and unused-chi charge account for
the difference between the fee and payouts. If the reward inputs are
invalid, a payout is unrepresentable or a recipient balance is nonnumeric,
the entire fee is burned. The contract outcome is preserved.

## VM Costs

One budget covers the entry function, nested calls, host operations,
storage, submitted bytes, returned data and any deployments. A factory shares
its budget with each child constructor. See the [Chi Cost Table](/reference/chi-costs)
for the raw schedule and resource limits.

## Sizing Transactions

Use `ContractingClient` with `metering=True` to check for regressions.
A [node estimate](#estimate-before-submission) accounts for the intended
sender, nonce, state and wire size.

## Paid and Free-Metered Modes

| Fee mode | Effect |
| --- | --- |
| `paid_metered` | Reserve the supplied budget and charge `chi_used / chi_rate` XIAN. |
| `free_metered` | Enforce metering and limits without an execution fee or fee-derived rewards. |

Genesis sets the initial fee policy. A [`chi_cost_change` vote](/node/governance-web#chi-and-validator-limits)
sets the number of chi per XIAN. A higher rate lowers the price of the same
work. Prefer the [fee fields from a simulation](/api/dry-runs#reading-the-fee-policy)
for the call you are quoting. If these are unavailable, read the
[current rate and policy](/api/#current-state-queries) at the same height.
Chi usage alone cannot tell you whether the network charges a fee.
Contracts can require deposits or payments in either mode.
Internal unmetered system work is exempt from transaction minimums.

## Transaction Minimums

Genesis stores two governance settings in `__chi_minimums`.

| Field | Default | Meaning |
| --- | ---: | --- |
| `min_tx_chi` | 250 | Minimum chi per metered transaction |
| `bytes_per_chi` | 16 | Number of signed wire bytes covered by one chi, rounded up to whole chi |

Count the full signed bytes submitted to consensus, including authentication.
Compact transactions count their binary envelope directly. Hex-encoded
transactions count both hex characters per encoded byte. RPC framing and
base64 wrapping are excluded. The VM's existing byte charge still applies
inside the measured execution cost.

The default minimum is 250 chi through 4,000 bytes and 251 chi at 4,001
bytes. A 100,871-byte private payment has a 6,305-chi minimum. If execution
costs more, the higher amount applies. The minimum adds no separate burn.

A budget below either minimum fails admission before execution. The same
rules apply to proposals, execution and dry runs. Validators can change both
fields through a [governed state patch](/node/protocol-governance#local-bundle).

## Chain Chi Caps

`__fee_policy` has the same three fields in every fee mode:

| Field | Meaning | Default |
| --- | --- | ---: |
| `tx_fee_mode` | `paid_metered` or `free_metered` | `paid_metered` |
| `max_tx_chi` | largest `chi_supplied` one transaction may submit | 200,000 |
| `max_block_chi` | largest sum of `chi_supplied` over one block's transactions | 3,000,000 |

Validators apply transactions in block order. The limits bound work per block.
A valid policy satisfies `0 < max_tx_chi <= max_block_chi <= 10,000,000`.
The native VM also limits one transaction to 1,000,000 chi. Genesis and
node startup enforce both constraints. To change the mode or caps, submit a
[governed state patch](/node/protocol-governance#local-bundle).

CheckTx enforces the transaction cap. Proposal construction, proposal
validation and execution also enforce the block cap. The block counts
**supplied chi** even if execution uses less. At 3,000,000 chi per block,
30 transactions supplying 100,000 chi each exhaust the budget. The
[byte limit](/node/performance#block-chi-capacity) can reduce capacity further.
Changing the block cap leaves the price of a transaction unchanged.

### Unused-chi charge

A transaction reserves block capacity based on its supplied budget.
In paid mode the sender pays for half the unused portion, rounded down.

```text
chi_used (receipt) = used + (chi_supplied - used) // 2
```

For a call at the 250-chi minimum, supplying 251 costs 250 chi.
Supplying 252 costs 251 chi. This surcharge is burned and earns no rewards.
In `free_metered` mode it does not apply.

## Estimate Before Submission

For ordinary calls, [simulate](/api/dry-runs) with the intended sender,
arguments and nonce. The estimate accounts for transaction size and, when
affordable, reserves the estimated fee against the sender’s balance. The
reservation can change the number of digits in a balance write, so the
smallest sufficient supply can slightly exceed measured work. An estimate
alone does not establish that the account can pay.

For ordinary calls, `xian-py` and `xian-js` add two chi to a successful
estimate by default. The helpers `chi_to_supply` and `chiToSupply` cap
the result at 200,000 and reject estimates above that default. The JavaScript
helper accepts a custom cap. Starting a withdrawal from a validator
(`undelegate` or `unbond_self`) gets 20 chi and claiming it (`claim_unbond`) 120,
because other withdrawals can change the validator's queue. `propose` and `vote`
of a DAO and `unlock` of `con_dao_power`
get 250, because a vote can turn the result.
`vote` of `validators` and `governance` gets 1900 for the same reason, so a vote that does
not decide pays 950 chi more. That covers every proposal on a network with up to 13
validators. With more validators, or with `hybrid` selection, a deciding vote that was
simulated before the vote ahead of it arrived can still fail with `Out of chi.`; vote
again.
`cancel_payout` of `dao` gets 40, because one more cancellation can stop the payout.
Pass the contract and function to the helper to get these margins. Check the chain's `max_tx_chi` before setting
an explicit limit.

State can change before inclusion. If a submission times out, check its
[receipt](/concepts/transaction-lifecycle#results) before signing a replacement.

## Contract Design

- minimize durable writes
- cache repeated reads in local variables
- keep stored keys and values compact
- avoid unnecessary cross-contract hops
- paginate broad storage scans
- expect proof-backed flows to cost more than simple public transfers

## Related Pages

- [Estimating Chi](/api/dry-runs)
- [Chi Cost Table](/reference/chi-costs)
- [Measuring Chi Costs](/smart-contracts/testing/chi-costs)
