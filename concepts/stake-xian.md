# Stake Your XIAN

You can lend your XIAN to a validator, one of the computers that run the network. In
return you get a part of the fees that people pay. This is called staking. The
[browser wallet](/tools/xian-wallet-browser) and the
[mobile wallet](/tools/xian-wallet-mobile) guide you through it under
**Settings → Staking**. The page of XIAN leads there too. In a terminal, use
`staking` of the [wallet CLI](/tools/xian-wallet-cli#stake).

## What to Know First

- **Your XIAN is not free at once.** Taking it out takes some days, on `mainnet` 14.
  The wallet reads the number from the network and shows it before you stake. In that
  time the XIAN earns nothing.
- **You can lose a part.** If the validator breaks the rules, the network takes a part of
  its stake and the same part of yours. For signing two different blocks at once this is
  5% by default. A penalty can also reach stake that is on its way out.
- **Nobody can promise an amount.** Rewards come from the fees on the network. That can
  be very little.
- **The validator can't spend your XIAN.** It stays in a contract, and only your account
  can take it out.

## Stake

1. Open **Settings → Staking** and choose **Stake XIAN**.
2. **Choose a validator.** You see its name, how much of the rewards it keeps, and how
   much is staked there. Anybody can choose any name, so compare the address if you
   look for somebody you know. Validators that take no new stake are at the end of the list
   and say why.
3. **Enter an amount.** Some XIAN stay in your wallet, because every later step costs a
   fee, also taking the stake out again. **Use the most** fills in the largest
   amount that leaves enough.
4. **Allow this amount.** The staking contract may then take exactly this amount.
   Nothing is staked yet. If you allowed it before, this step is left out.
5. **Stake.** The review shows once more what happens and what it costs.

The page then shows what your stake is **worth now**. This is the amount on the network, so
it is smaller after a penalty.

## Collect Rewards

Open your validator on the page and choose **Collect rewards**. They go to your balance and
your stake stays where it is. The wallet warns you if the fee is higher than the
rewards. Staking more and taking out also pay the open rewards.

**Rewards received so far** needs a node that keeps a history. Without one, the
wallet says that it can't tell.

## Take Your XIAN Out

Taking out has two steps with some days in between.

1. Open your validator, choose **Take out**, and enter an amount or
   choose **Take out everything**. The stake is then **On its way out**, with the date
   on which it is free.
2. When the date has come, choose **Move to wallet**. Until you do, the XIAN stays in the
   contract. It doesn't get lost, but it earns nothing. The wallet reminds you
   on **Home**.

Before you sign, the wallet tells you if your withdrawal leaves the validator with less
stake than it needs. It then stops being active, and all stake left there earns nothing.

## When Something Is Different

| The wallet says | What it means |
| --- | --- |
| Shut out | The network has shut the validator out for a fault. Stake there earns nothing until it is let in again. You can take yours out. |
| Too little stake | The validator has less stake than it needs to be active. While it is not active, stake there earns nothing. |
| Not active yet | The validator waits for its admission. Stake there earns nothing until then. |
| Stops soon, Stopped | The validator leaves. Take your stake out and choose another one. |
| Penalty open | A penalty is being decided. Until then nothing can be staked, taken out or moved. This is over after a few blocks as a rule. |
| Penalties took all of it | Nothing is left of this stake. The last step only takes the entry off your list. |
| No staking here | The network has no staking that the wallet can use. |

An account from the old network needs new keys before it can stake. The wallet leads you to
[Protect your account](/concepts/move-old-xian#in-a-wallet).

If you run a validator, its own stake is managed with the validator's tools, not in the
wallet. The page shows it, but doesn't change it.

If the wallet closes or loses the connection while it sends, open the page again. It shows
what the network has. The wallet never sends a step a second time by itself.

## Related Pages

- [Staking Mechanics](/node/staking) has the rules of the contract
- [Becoming a Validator](/node/validators)
- [Account Security](/concepts/account-security)
