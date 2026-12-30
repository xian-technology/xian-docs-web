# System Contracts

The genesis block deploys these contracts. Their sources and constructor
arguments are in [`xian-configs/contracts`](https://github.com/xian-technology/xian-configs/tree/main/contracts).
Genesis deploys them as `sys`, an account nobody can sign for, so none of them
has a hidden owner.

## Overview

| Contract | Purpose | Who controls it |
| --- | --- | --- |
| `submission` | deploys contracts, changes runtime owner and developer | nobody; each contract's owner or developer |
| `currency` | the native token XIAN | nobody; `governance` can edit the display fields |
| `token_factory` | creates standard tokens | nobody |
| `time_checkpoints` | records the time of the next block for contracts that need a safe clock | nobody; the node writes the times |
| `chi_cost` | chi per XIAN | `validators`, by vote |
| `rewards` | how fees are split | `validators`, by vote |
| `dao` | the network treasury | `validators`, by vote |
| `foundation` | holds XIAN for the foundation | the foundation owner |
| `validators` | validator set, stake, delegation, network votes | the active validators |
| `validator_penalties` | carries out slashing over several blocks | `validators` |
| `governance` | contract calls, state patches, protocol upgrades | the active validators |
| `con_nameservice` | names for accounts | its manager |
| `con_name_auctions` | auctions of names | nobody |
| `con_name_offers` | offers to buy names | nobody |
| `con_pairs`, `con_dex`, `con_dex_helper` | the DEX | the DEX owner |
| `con_dao_power`, `con_dao_factory` | voting power and creation of DAOs | nobody |
| `con_foundation` | the money of the Xian Foundation, `mainnet` only | two of its three members |

`submission` is built into the VM. The others are ordinary contracts whose
source and state anyone can read. The account registry `_accounts` is not a
contract: the node keeps the keys of [accounts](/concepts/account-security)
there, and contracts cannot write to it.

## Money

### `currency`

XIAN follows [XSC-0001](/smart-contracts/standards/xsc-0001) with
[account permits](/smart-contracts/standards/xsc-0002). The supply is set at
genesis and there is no function to create more.

| Function | Use |
| --- | --- |
| `transfer(amount, to)` | send XIAN |
| `approve(amount, to)`, `permit(...)` | allow another account or contract to spend |
| `transfer_from(amount, to, main_account)` | spend an allowance |
| `balance_of(address)` | read a balance |
| `validate_account(account)` | check the format of an account |
| `change_metadata(key, value)` | `governance` only: name, symbol, logo and website |

### `token_factory`

`create_token(...)` deploys a fixed-supply [XSC-0001 token](/smart-contracts/standards/xsc-0001#factory-created-tokens)
in one call and emits `TokenCreated`. The caller becomes the token's developer
and receives its developer rewards.

### `chi_cost` and `rewards`

Read the active rate from the state key `chi_cost.S:value` and the fee split from
`rewards.S:value`. Only `validators` can call these two contracts, and only an
approved vote changes the values. See [Chi and Metering](/concepts/chi).

### `dao`

The network treasury. It holds XIAN and any other token sent to it, and receives
slashed stake. An approved `dao_payout` vote schedules a payout, and `pay(...)` runs
it seven days later at the earliest. Until then, validators can
[cancel it](/concepts/governance#payouts-from-the-treasury) with `cancel_payout(...)`.
The [DAOs that users create](/products/dao) are separate contracts.

### `foundation`

The owner can `withdraw` XIAN held by the contract. Ownership moves in two
steps: `change_owner` names a successor and `accept_ownership` completes it.
A foundation share of the fees, if validators vote for one, goes to the owner's
account. On `mainnet` the owner is `con_foundation`.

### `con_foundation`

The Xian Foundation of the `mainnet` bundle. It is a [DAO](/products/dao) with three
members, where two of them approve every payment. `con_dao_factory` doesn't list it,
because genesis created it, but its source and functions are the same.

## Validators and Governance

- `validators` manages registration, stake, delegation, rewards, exits and
  network votes. See [Becoming a Validator](/node/validators) and
  [Staking Mechanics](/node/staking).
- `validator_penalties` spreads a slash with many pending withdrawals over
  several blocks. See [Slashing and Evidence](/node/staking#slashing-and-evidence).
- `governance` handles contract calls, state patches and protocol upgrades. See
  [Protocol Governance](/node/protocol-governance).

[Network Governance](/concepts/governance) explains which of the two decides what.

## Time

`time_checkpoints` gives contracts the time of a block that did not exist when
the call was made. This matters after an idle period, when `now` can be older
than the moment the user signed.

1. A contract calls `request_anchor()` and stores the current height.
2. The node records the time of a later block, up to 32 requests per block.
3. `get_anchor(height)` returns that time, or `None` until it exists.

Unbonding, name registrations and [curated staking](/smart-contracts/staking)
use it. No extra transaction is needed.

## Products in Genesis

The nameservice with its auctions and offers, the DEX and the DAO contracts are part of the genesis block, so
nobody else can take their names. Read [Nameservice](/products/nameservice),
[DEX](/products/dex) and [DAO](/products/dao) for their functions.

## Read a Contract

```python
from xian_py import Xian

with Xian("http://127.0.0.1:26657") as client:
    print(client.get_contract_source("rewards"))
    print(client.get_state("rewards", "S", "value"))
```

## Related Pages

- [Network Parameters](/reference/network-parameters)
- [Contract Submission Internals](/reference/submission-internals)
- [Contract Library](/smart-contracts/contract-library)
