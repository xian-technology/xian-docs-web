# Chi and Metering

Chi is Xian's deterministic execution budget and fee unit. It is not a separate
token.

Every user transaction must supply enough chi to meet both
[transaction minimums](#transaction-minimums) in `paid_metered` and
`free_metered` mode. Internal unmetered system work is exempt. The runtime meters VM work, host calls,
storage, transaction bytes, return data, and native bridges against that limit.
If execution runs out of chi, its state and events roll back.

## Accounting

```text
execution_chi = (raw_meter_cost // 1000) + 5
minimum = max(min_tx_chi, ceil(signed_wire_bytes / bytes_per_chi))
used = max(execution_chi, minimum)
```

The 5-chi VM base counts against the supplied budget. Execution stops at
that limit. The largest of the three amounts sets the charge before the
[unused-chi charge](#unused-chi-charge). In `paid_metered` mode, the
sender must be able to cover that limit during admission and at execution.
Execution reserves the full supplied budget at the entry chi rate; contracts
can spend only the remaining native balance. Unused chi is refunded except
for the [unused-chi charge](#unused-chi-charge): half of the supplied chi
the transaction did not use. The receipt's `chi_used` is the chi the sender is
charged for, including that charge. CheckTx checks the sender's ability to
cover `chi_supplied / chi_rate`. Execution checks the transfer amount after
reserving the fee. For example, at 500 chi per XIAN, a limit of 1,000 chi
reserves 2 XIAN. CheckTx can accept a transfer of 1 XIAN from a sender with
2 XIAN. The reservation leaves nothing to transfer, so execution fails,
consumes the nonce and charges a fee.
In `free_metered` mode, the transaction remains metered but the runtime creates
no execution-fee debit or fee-derived rewards.

A failed execution in paid mode still debits its consumed chi. Every failed
metered transaction is subject to the same minimums and the unused-chi
charge on the rest of its limit, including one
that fails before execution starts, for example
because the target contract does not exist or cannot be prepared. Such a
transaction still gets a failed receipt and consumes its nonce.
Machine-dependent host faults (out of memory, operating system or storage
errors) halt the node instead of producing a receipt.

The [governed reward split](/node/staking#rewards-and-commission) applies to
the fee of every paid execution, successful or failed. A failed call earns no
developer reward: the developer share goes to the validators, as it does for a
contract without a developer. A sender whose balance cannot cover the failure
fee is charged the whole balance, and exactly that amount is paid out; a
negative balance is left as it is and pays nothing. A sender whose balance is
not a number cannot pay: the transaction fails with `Sender balance is not a
number.`, is charged nothing and leaves the balance untouched. The failed
receipt lists the payouts in `rewards` and `reward_records`.

Rewards are paid in full or not at all. If a reward input has a type it may
not hold (a split that is not four numbers, a foundation owner, validator,
reward key or developer that is not a string, a validator term that is not a
number), an amount cannot be represented, or a recipient's balance is not a
number, the transaction pays no rewards and its fee is burned. The
transaction itself is unaffected, so the governance transaction that repairs
the configuration still runs. The native-token supply only shrinks by the
governed burn share (with its rounding dust), by the unused-chi charge and by
fees burned this way.

Fee and reward arithmetic uses the contract decimal type (30 fractional
digits; products and quotients truncated toward zero). The fee is
`chi_used / chi_rate`. Each share of it is computed from the paid chi, which
stops at the chi the execution used: the unused-chi charge earns no reward and
is burned
(proportional shares as `amount × weight ÷ total weight` with one truncation,
the last participant of a split taking what is left, the foundation share
rounded down to 8 places) and divided by the chi rate. So the payouts never
exceed the fee, none is negative, and what is not paid out (the governed burn
share, the truncation dust and the unused-chi charge) is burned: paid out plus
burned equals the fee exactly. A split whose validator, foundation and developer ratios are negative
or sum to more than one pays no rewards (the fee is burned).

When several contracts pay the same developer, the VM adds their chi shares
in contract-name order. Each contract's receipt records the increase in the
developer's cumulative XIAN credit. Fractional remainders carry forward so
the records add up to the exact amount credited.

## VM Costs

| Constant | Value |
| --- | ---: |
| storage read | 2 raw units per encoded byte |
| storage write | 25 raw units per encoded byte |
| submitted transaction bytes | 1 raw unit per byte |
| returned value bytes | 25 raw units per encoded byte (less than 128 KiB) |
| VM base cost | 5 chi |
| transaction minimum (genesis) | 250 chi |
| signed wire size minimum (genesis) | 1 chi per started 16 bytes |
| contract deployment, charged before compiling | 15,000,000 raw units plus 100 per submitted source byte |
| initial paid-mode conversion in the canonical bundles | 500 chi per XIAN |

The VM has a fixed compute and host-operation gas schedule. Cross-contract calls
pay a fixed dispatch cost plus the complete work of the called contract.
Hashing, signature verification, native payment verification, and other native bridges have
explicit costs.

One budget covers the entire execution: the entry function, nested calls, host
operations, and every deployed contract's module and constructor work. A factory
that deploys several children cannot obtain a fresh budget for each child.
Failed calls retain their measured cost even though their writes and events
roll back. Execution also has hard ceilings: the chain's per-transaction cap
(`max_tx_chi`, see below) and the VM's own limit of 1,000,000 chi for one V2
transaction. Increasing the submitted limit cannot remove either.

## Sizing Transactions

Keep writes and returned collections small, and supply an explicit positive
chi budget. The VM charges encoded storage and return bytes as well as
computation. The [Chi Cost Table](/reference/chi-costs) lists the VM's byte costs
and operation-specific limits.

With `metering=True`, `ContractingClient` tests use native V2 metering, but their state, call
context and supplied transaction bytes can differ from a submitted transaction.
Use a node simulation to estimate the intended transaction.

## Paid and Free-Metered Modes

Paid mode converts execution to native-token cost:

```text
token_cost = chi_used / chi_rate
```

The canonical bundles start at **500 chi per XIAN**, so each charged chi
costs 0.002 XIAN. Validator governance can change the rate. Applications
should [query `chi_cost.S:value`](/api/#examples) on the target network
before quoting a fee. Changing a bundle affects fresh genesis builds only.

The fee mode is a chain setting chosen at genesis, not node configuration.
Genesis stores it as the consensus state value `__fee_policy`, which is part
of the state hash, so every validator applies the same policy.

## Transaction Minimums

Fresh genesis stores two governance settings in `__chi_minimums`.

| Field | Default | Meaning |
| --- | ---: | --- |
| `min_tx_chi` | 250 | Minimum chi per metered transaction |
| `bytes_per_chi` | 16 | Number of signed wire bytes covered by one chi, rounded up to whole chi |

Count the full signed bytes submitted to consensus, including authentication.
Compact transactions count their binary envelope directly. Hex-encoded
transactions count both hex characters per encoded byte. RPC framing and
base64 wrapping are excluded. The VM's existing byte charge still applies
inside the measured execution cost.

At the defaults, the minimum is 250 chi through 4,000 bytes and 251 chi at
4,001 bytes. A small call measuring 36 chi uses 250 chi. A transfer measuring
481 chi with a 3,674-byte envelope still uses 481 chi. The minimum participates
in the normal reward split with no extra burn rule.

A budget below either minimum fails admission before execution. The same
rules apply to proposals, execution and dry runs. Validators can change both
fields through a [governed state patch](/node/protocol-governance#local-bundle).

## Chain Chi Caps

`__fee_policy` has the same three fields in every fee mode:

| Field | Meaning | Default |
| --- | --- | ---: |
| `tx_fee_mode` | `paid_metered` or `free_metered` | `paid_metered` |
| `max_tx_chi` | largest `chi_supplied` one transaction may submit | 200,000 |
| `max_block_chi` | largest sum of `chi_supplied` over one block's transactions | 500,000 |

Blocks execute serially. These caps bound the metered work in each block.
Elapsed time also depends on the validator’s hardware and storage. A valid policy keeps
`0 < max_tx_chi <= max_block_chi <= 10,000,000`, and `max_tx_chi` must not
exceed the VM's per-transaction ceiling (`runtime_info()["max_tx_chi"]`,
1,000,000 chi). Genesis building and node startup both refuse a policy that
breaks these rules. A running chain changes the policy only through a
[governed state patch](/node/protocol-governance#local-bundle), and nodes
refuse a patch bundle whose policy breaks them.

The caps are enforced at every stage. CheckTx rejects a transaction whose
`chi_supplied` exceeds `max_tx_chi`. PrepareProposal packs transactions only
while the block's `chi_supplied` sum fits `max_block_chi`, and
ProcessProposal and FinalizeBlock reject a block or transaction that breaks
either cap. The rejection message names the cap.

The block cap counts the chi each transaction **supplies**, the only amount
known before execution, not the chi it uses. Oversupplying therefore shrinks
how many transactions fit in a block: with the default 500,000 block cap,
transactions that each supply 100,000 chi fill a block after five. Supply the
simulated estimate (plus the SDKs' 2-chi margin) rather than a large fixed
budget.

### Unused-chi charge

Because capacity is counted by supplied chi, supplied chi that goes unused
still kept other transactions out of the block. In paid mode a transaction is
therefore charged half of the chi it supplied but did not use, rounded
down, on top of the chi it used:

```text
chi_used (receipt) = used + (chi_supplied - used) // 2
```

`used` includes the transaction minimums. A transaction that runs out of
chi uses its whole limit and leaves nothing unused. The charge is burned: fee rewards are computed on `used` alone, so
no validator, delegator or contract developer earns from wasted capacity.
For a call at the 250-chi minimum, supplying 251 costs 250 chi.
Supplying 252 costs 251 chi, or 0.502 XIAN at 500 chi per XIAN. Actual execution can differ from a simulation
if the state changes before inclusion.
`free_metered` chains charge no fees, so they charge no unused chi either. A
sender whose balance cannot cover its reservation when the transaction
executes pays the failure charge from what is left, as any failure does.

Choose the policy in the network genesis. For local development, select a
[localnet genesis profile](/node/malachite-localnet) with the fee mode and
account authorization required for the test. Joining nodes use the committed
policy from the agreed genesis.

On a `free_metered` network, contracts can still require payments or deposits.

## Estimate Before Submission

For ordinary calls, [simulate](/api/dry-runs) with the intended sender,
arguments and nonce. The estimate accounts for transaction size and, when
affordable, reserves the estimated fee against the sender’s balance. The
reservation can change the number of digits in a balance write, so the
smallest sufficient supply can slightly exceed measured work. An estimate
alone does not establish that the account can pay.

When you omit the limit, `xian-py` and `xian-js` add two chi to a successful
estimate, capped at 200,000. The helpers `chi_to_supply` and `chiToSupply`
reject larger estimates. A chain can set a different `max_tx_chi`. Check
its policy when choosing an explicit limit.

For example, if a transfer uses 481 chi and you supply 483, the unused
charge is one chi. The paid receipt reports 482 chi. At 500 chi per XIAN,
the sender reserves 0.966 XIAN and pays **0.964 XIAN**. The reward split
applies to the 481 execution chi. Actual costs depend on the input and state.

State can change before inclusion. If execution runs out of chi, the
contract’s changes roll back, the nonce is consumed and paid mode charges
the supplied budget. Confirm failure in the receipt before estimating a
replacement. Use a [local budget](/reference/chi-costs#native-private-payments)
for experimental private payments.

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
