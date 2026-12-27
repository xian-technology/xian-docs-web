# The XIAN Token

XIAN is the native token of the network. It is a contract named `currency` and
follows the same [token standard](/smart-contracts/standards/xsc-0001) as every
other fungible token on Xian.

## What It Is Used For

- **Fees.** The sender of a transaction pays its [execution cost](/concepts/chi)
  in XIAN.
- **Staking.** Validators bond XIAN, and holders can [delegate](/node/staking)
  to them for a share of the fees.
- **Payments.** People, contracts and [DAOs](/products/dao) hold and send it.
- **Products.** [Names](/products/nameservice) are paid in XIAN, and the
  [DEX](/products/dex) trades it against other tokens.

## Supply

Genesis lists every initial balance, and the total supply is their sum. The
contract has no function to create XIAN. There is no inflation: validators and
delegators earn fees and receive no new tokens.

Amounts have up to 30 decimal places. See [Numbers](/smart-contracts/numbers).

## Where a Fee Goes

```mermaid
flowchart LR
  Sender["Sender pays the fee"] --> Work["Work done"]
  Sender --> Unused["Half of the unused budget"]
  Work -->|70%| Validators["Validators and delegators"]
  Work -->|30%| Developers["Contract developers"]
  Unused --> Burn["Burned"]
```

- **Validators** share their part by voting power. Each keeps a commission and
  the part of its own stake; the rest goes to its delegators.
- **Developers** of the contracts that did the work share theirs by execution
  cost. The deployer is the developer until it
  [passes the role on](/reference/submission-internals#changing-metadata).
- **Burning** takes half of the chi that was supplied and not used, plus rounding
  remainders. Burned XIAN leaves the sender's balance and reaches nobody.
  `metadata["total_supply"]` keeps the amount from genesis.

A failed transaction pays too, and its developer share goes to the validators.
Validators can also vote for a burn or a foundation share. See
[Rewards and Commission](/node/staking#rewards-and-commission).

## Funds Held by the Network

| Contract | Holds | Who can spend it |
| --- | --- | --- |
| `dao` | the network treasury, including slashed stake | validators, with a `dao_payout` vote and a [seven-day wait](/concepts/governance#payouts-from-the-treasury) |
| `foundation` | XIAN sent to the foundation | the foundation owner |
| `validators` | bonds, stake, delegations and unclaimed rewards | their owners, under the staking rules |

## Read a Balance

```python
from xian_py import Xian

with Xian("http://127.0.0.1:26657") as client:
    print(client.get_balance("<address>"))
```

Applications should identify XIAN by the contract name `currency`. Any other
token can call itself XIAN.

## Related Pages

- [Chi and Metering](/concepts/chi)
- [System Contracts](/reference/system-contracts)
- [Private XIAN Payments](/concepts/private-xian)
