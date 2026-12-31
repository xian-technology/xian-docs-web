# Nameservice

A name such as `alice` stands for an account. Wallets, explorers and bots show
it and accept it in place of the 64-character address. The registry is the
contract `con_nameservice`, part of the genesis block. It implements
[XSC-0006](/smart-contracts/standards/xsc-0006). The
[`xian-names` repository](https://github.com/xian-technology/xian-names) has the
contracts and the website.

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
[wallet app](/tools/xian-wallet-app) register and renew names, set the
picture and pay by name.

## Use The Website

The website finds and buys names, and each name has a page of its own with its
picture, text and link, such as `/alice`. Owners change that page there, renew the
name or give it away. The site also shows

- the names and payments of every account,
- how many names there are, who holds the most and what was paid for them,
- [auctions](#auctions) and [offers](#offers).

These figures come from the index of the node. On a node without one, buying and
looking up names still works. Start the site on your computer:

```bash
cd xian-names/web
npm install
npm run dev   # http://localhost:5191
```

Build the packages in the sibling `xian-js` checkout first with `npm ci && npm run
build`. The site reads the node at `http://127.0.0.1:26657`. Choose another one in
the footer, or set `VITE_XIAN_RPC_URL` before you start it.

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
name or to deliver an approved one. A name reaches a contract only when that contract
fetches it, so nobody can lock an approved name in there.

Every purchase is an event with the `price` paid and the `days` bought: `0` days for a
name that never ends.

## Auctions

`con_name_auctions` sells a name to the highest bidder. It is part of the genesis block,
and the registry allows it there. The manager can stop new auctions; running ones still
end normally.

| Function | Who | Effect |
| --- | --- | --- |
| `start_auction(name, price, days)` | owner | offer an approved name for 1 to 14 days, from `price` whole XIAN |
| `bid(name, amount)` | everyone but the seller | bid at least 5 % more than the highest bid |
| `settle(name)` | everyone, after the end or lease expiry | complete the sale or refund the highest bid on an expired lease |
| `cancel(name)` | seller, before the first bid | get the name back |
| `get_auction(name)` | everyone | highest bid, lowest next bid and end |

The contract holds the name and the highest bid until somebody calls `settle`. Whoever
is outbid gets the money back at once. A bid in the last ten minutes gives others ten
minutes to answer. There is no fee and no owner.

Starting an auction clears the name's records and primary name, even if nobody
bids. At the start, a lease must cover at least 30 days beyond the scheduled
end. Check the actual expiry before bidding. Late bids can extend the auction.
If the lease expires before settlement, bidding stops. Anyone can finish the
auction on the name page to refund the highest bid, even if someone else has
since registered the name.

## Offers

`con_name_offers` lets an account offer XIAN for a name that somebody else has. It is part
of the genesis block and allowed there too.

| Function | Who | Effect |
| --- | --- | --- |
| `make_offer(name, amount)` | everyone but the owner | offer whole XIAN, in place of your earlier offer |
| `withdraw(name)` | the buyer, at any time | take the offer and its money back |
| `accept(name, buyer, amount)` | owner | sell an approved name for the money of an offer |

Approve the amount in `currency` for the contract before you make an offer. The contract
holds the money, so an offer can always be paid. An offer is for the name, whoever has it:
if the name gets another owner, that one can accept it. There is no fee and no owner.

To accept, the owner first approves the name for `con_name_offers`. `accept` takes the
amount the owner saw and fails if the buyer has changed the offer since then. The page of
the name is emptied, and a name bought for a period must be valid for 30 more days.

::: warning
The project tested these contracts, but nobody audited them independently.
:::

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
- [Contract functions and design decisions](https://github.com/xian-technology/xian-names/blob/main/contracts/README.md)
- [Names in xian-js](/tools/xian-js)
- [Network Parameters](/reference/network-parameters#products-in-genesis)
