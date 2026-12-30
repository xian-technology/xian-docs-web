# Nameservice

A name such as `alice` stands for an account. Wallets, explorers and bots show
it and accept it in place of the 64-character address. The registry is the
contract `con_nameservice`, part of the genesis block. It implements
[XSC-0006](/smart-contracts/standards/xsc-0006).

## Names

- 3 to 32 letters (`a` to `z`) and digits. Capital letters are accepted and
  stored in lowercase.
- A name that is already a contract, such as `currency`, cannot be registered.
- A name costs 500 XIAN for one period of 365 days, or 10,000 XIAN forever. The
  manager can change both prices and the period.
- A name with a period can be renewed at any time. Its owner can also make it
  permanent, for the full price: paid time is not refunded.
- An expired name is free for anyone. A name bought forever never expires, also
  when it gets a new owner.
- A name can hold up to 20 public records, such as a picture, a website and a
  description. A key has up to 64 characters and a value up to 256.

A name shows who registered it first. It does not prove who somebody is.

## Use a Wallet

The [browser wallet](/tools/xian-wallet-browser#your-names) and the
[mobile wallet](/tools/xian-wallet-mobile) register, renew and transfer names,
set the picture and pay by name.

## Register From Python

Approve the price first. The contract takes it from your account.

```python
import os

from xian_py import Wallet, Xian

wallet = Wallet(private_key=os.environ["XIAN_WALLET_PRIVATE_KEY"])

with Xian("http://127.0.0.1:26657", wallet=wallet) as client:
    names = client.contract("con_nameservice")
    client.contract("currency").send(
        "approve", kwargs={"amount": 500, "to": "con_nameservice"}, wait_for_tx=True
    )
    names.send("mint_name", kwargs={"name": "alice"}, wait_for_tx=True)
    print(client.call("con_nameservice", "resolve", {"name": "alice"}))
```

The period starts with a later block, so `expiry_of` returns `None` for a few
seconds. Wait for a date before you send the next transaction for that name.

To keep the name forever, approve 10,000 XIAN and send
`{"name": "alice", "forever": True}`. For such a name `expiry_of` always returns
`None`, and the state `con_nameservice.permanent:alice` is `True`.

## Functions

| Function | Who | Effect |
| --- | --- | --- |
| `resolve(name)`, `owner_of(name)` | everyone | the account behind a name |
| `primary_name(address)` | everyone | the name an account chose to show |
| `expiry_of(name)` | everyone | when the name expires; `None` if it never does |
| `get_records(name)` | everyone | the public records |
| `mint_name(name, forever=False)` | everyone | register a free or expired name, for one period or forever |
| `renew_name(name, forever=False)` | owner | add one period, or make the name permanent |
| `transfer(name, to)` | owner | give the name away |
| `approve(name, to)`, `revoke_approval(name, to)` | owner | allow delivery to one account |
| `transfer_from(name, to, main_account)` | everyone | deliver an approved name |
| `set_primary_name(name)` | owner | show your account with this name |
| `set_records(name, records)` | owner | change the given records; empty text removes one |

Records, the primary name and approvals end when a name gets a new owner. A
renewal keeps them. A contract needs an entry in the allowlist to register a
name or to deliver an approved one.

## The Manager

One account manages the registry and receives the payments. It can change the
prices, the period and the contract allowlist, and open or close registration.
It cannot take a name away from its owner.

Handing over the role takes two steps. `set_manager` names the successor, who
takes over with `accept_manager_role`. Until then the current manager keeps the
role and the payments, and can stop with `cancel_manager_handover`.
`get_pending_manager` returns the named successor.

## Related Pages

- [XSC-0006: Name Resolution](/smart-contracts/standards/xsc-0006)
- [Names in xian-js](/tools/xian-js)
- [Network Parameters](/reference/network-parameters#products-in-genesis)
