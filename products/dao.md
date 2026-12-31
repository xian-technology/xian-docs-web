# Xian DAO

A DAO lets a group hold funds together and decide by vote what happens with
them. The [DAO repository](https://github.com/xian-technology/xian-dao) contains
the contracts and the website to create a DAO, propose, vote and carry out what
was approved.

A DAO on Xian is one contract. Its account is the treasury. A proposal is a list of
contract calls, such as a payment, and the DAO makes these calls itself once
members approve them. There is no owner, no upgrade function and no fee.

::: warning
The project tested and reviewed these contracts, but nobody audited them
independently. If a fault is found, nobody can change them quickly: they have no
owner, and only a state patch that the network's validators approve can fix them.
:::

A DAO is independent of the network's own votes. Validators decide about the
network through [protocol governance](/node/protocol-governance).

```mermaid
flowchart LR
  Account -->|lock tokens, delegate| Power["Voting power"]
  Account -->|create_dao| Factory["DAO factory"]
  Factory -->|deploys| DAO["Your DAO"]
  Account -->|propose, vote, execute| DAO
  DAO -->|votes at an earlier block| Power
  DAO -->|approved calls| Any["Tokens, other contracts"]
```

## On-Chain Contracts

| Contract | Role |
|----------|------|
| `con_dao_power` | counts votes: holds locked tokens and the seats of DAOs, and remembers the votes of every account per block |
| `con_dao_factory` | creates DAOs and lists them |
| one contract per DAO | treasury, proposals, votes and rules, under the name its creator chose |

`con_dao_power` and `con_dao_factory` are part of the genesis block, so nobody
else can take their names. Neither has an owner. Anyone can deploy a contract that
looks like a DAO: `con_dao_factory.get_creation(contract)` returns a record only
for DAOs that the factory made.

## Who Votes

Choose one of two ways when you create a DAO. It cannot be changed later.

- **Token.** Members lock a token in `con_dao_power`. One locked token is one vote,
  in every DAO that votes with this token. Unlocking takes the votes away at once
  and pays the tokens out after three days on a standard network. Tokens that charge
  a fee on transfer cannot be locked. Locking and withdrawing must each debit
  the sender and credit the recipient by exactly the requested amount. If a
  token adds a fee after you lock it, your withdrawal stays pending. Retry
  once the token supports exact transfers again. Tokens sent directly to the
  contract earn no votes and cannot make up a shortfall.
- **Seats.** Each member on a list has a number of votes. Only an approved proposal
  changes the list.

Members can delegate their votes to another account and take them back at any time,
also while they have nothing locked. A delegation stays when everything is unlocked and
counts again with the next lock.
Locked tokens stay the property of the member. They are not part of the treasury.

## From Proposal To Execution

1. **Propose.** A proposal has a title, an optional reason and up to ten calls.
   Without calls it records a decision. An account can have five open proposals.
2. **Vote.** Members vote for, against or abstain, once, with an optional public
   reason. Votes count as they stood in the block before the proposal, so tokens
   bought or borrowed later have no vote on it.
3. **Wait.** An approved proposal with calls waits for the time set in the rules, so
   members can react.
4. **Execute.** Anyone can run it within 14 days. Either all calls happen or none.

The proposer can cancel while voting is open. A DAO can also name a guardian, who can
cancel any proposal before it runs, except one that only replaces the guardian.

## Rules

| Rule | Allowed | Meaning |
|------|---------|---------|
| `voting_seconds` | 5 minutes to 30 days | how long a vote lasts |
| `delay_seconds` | 0 to 30 days | wait between approval and execution |
| `quorum_percent` | 0 to 100, above 0 with seats | share of all votes that must be cast for or abstain |
| `quorum_votes` | above 0 with a token, 0 with seats | the quorum is never lower than this |
| `approval_percent` | 50 to 100 | share of votes for among for and against; for must always be more than against |
| `proposal_votes` | 0 or more with a token, 0 with seats | votes needed to make a proposal |
| `early_close` | `True` or `False` | end the vote once the missing votes cannot stop the approval; a certain defeat stays open |

When a quorum or approval threshold falls between two voting units, the DAO
requires the next whole unit. A result just below the threshold cannot pass
or end voting early. Updating the factory changes newly created DAOs only.
Existing DAOs keep their deployed code.

Rules, profile and guardian change only through an approved proposal. Open proposals
keep the rules they started with. If a vote shortly before the end turns the result,
voting goes on for a quarter of the voting period, at most a day. This time, and the
wait after an early end, count from the block after the vote, so a halt of the network
cannot use them up.

## Use The Website

```bash
cd xian-dao/web
npm install
npm run dev   # http://localhost:5190
```

Build the packages in the sibling `xian-js` checkout first with `npm ci && npm run
build`. The site reads the node at `http://127.0.0.1:26657`. Choose another one in the
footer, or set `VITE_XIAN_RPC_URL` before you start it.

Everything can be read without a wallet. A proposal page says in words what each call
does and tries it against the current chain, so voters see whether it would work.
Creating, proposing and voting are confirmed in the
[browser wallet](/tools/xian-wallet-browser), or in the
[wallet app](/tools/xian-wallet-app) through WalletConnect.

## Create A DAO From Python

Send XIAN or any token to the name of the DAO contract to fill its treasury.

```python
import os

from xian_py import Wallet, Xian

DAY = 24 * 60 * 60
wallet = Wallet(private_key=os.environ["XIAN_WALLET_PRIVATE_KEY"])

with Xian("http://127.0.0.1:26657", wallet=wallet) as client:
    factory = client.contract("con_dao_factory")
    arguments = {
        "contract": "con_garden_club",
        "name": "Garden Club",
        "seats": {wallet.public_key: 1},
        "settings": {
            "voting_seconds": 3 * DAY,
            "delay_seconds": DAY,
            "quorum_percent": 50,
            "quorum_votes": 0,
            "approval_percent": 50,
            "proposal_votes": 0,
            "early_close": True,
        },
    }
    result = factory.send("create_dao", kwargs=arguments, chi=30_000, wait_for_tx=True)
    print(result.receipt.success)
    print(client.call("con_garden_club", "get_dao", {})["name"])
```

Creating a DAO costs about 25,000 chi, a proposal 1,800, locking tokens 830 and a
vote 1,620, no matter how many members have voted. A vote that turns the result or
ends the voting costs up to 1,800. It can need about 190 chi more than its simulation
showed, so leave some room.

## Installing The Contracts

A standard localnet already has them. On a network without them, set
`XIAN_WALLET_PRIVATE_KEY` to a funded account. It pays for the deployment and gets no
rights over the contracts. Contracts that exist are left alone. Run from `xian-dao`:

```bash
uv run --project ../xian-cli xian contract bundle validate contract-bundle.json
uv run --group deploy python scripts/deploy.py --node-url http://127.0.0.1:26657
```

`--unlock-seconds` sets how long unlocked tokens stay in the contract. No function can
change it later. The [scripts](https://github.com/xian-technology/xian-dao/tree/main/scripts)
folder also fills a local network with demo DAOs.

## Related Pages

- [Products overview](/products/)
- [Protocol governance](/node/protocol-governance)
- [Contract functions and design decisions](https://github.com/xian-technology/xian-dao/blob/main/contracts/README.md)
