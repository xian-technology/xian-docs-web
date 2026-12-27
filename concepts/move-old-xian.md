---
description: Keep your old Xian address and balance on the new network by giving the address new keys once, within one year after launch.
---

# Move your old XIAN to the new network

**Your address and your balance move with you. You give the address new keys once,
within one year after launch.** The new network only accepts accounts with
post-quantum keys, and your old key can't sign payments there.

::: info The new network has not started yet
The launch date, the last day to upgrade and the chain ID will be on this page once they are fixed.

- Launch: to be announced
- Last day to upgrade: one year after launch
:::

## What you get

A snapshot of the old network at an announced block sets the balances. You can still
collect small amounts on one address before that. Whatever happens on the old network
after that block does not count.

| Your address holds | On the new network |
| --- | --- |
| 10 XIAN or more | the same amount |
| less than 10 XIAN, but at least 1 USDC | exactly 10 XIAN, so you can pay for the upgrade |
| less than 10 XIAN and less than 1 USDC | nothing. This address is not carried over |

Only XIAN and USDC move. Other tokens, NFTs and names of the old network do not: swap tokens
before the snapshot if you want to keep their value.

Each address counts on its own. If you have several small ones, send everything to
one of them before the snapshot. XIAN on an exchange, in a DEX pool or in another contract is
not at your address: withdraw it to your own address in time. What is still in
a pool or contract then goes to the treasury of the network. How and when USDC
arrives on the new network is not decided yet.

## Before you start

- You need the **private key or recovery phrase** of the old address. Nobody can
  replace it.
- The upgrade costs **8.192 XIAN**. It comes out of the balance of the address.
- Get the address of a node and the chain ID from this site, not from a message.
- Nobody from Xian asks for your key or phrase, and you never have to send XIAN
  anywhere to upgrade.

## In a wallet

The [browser wallet](/tools/xian-wallet-browser) and the
[mobile wallet](/tools/xian-wallet-mobile) guide you through it. Update the wallet first.

1. Import your old private key or recovery phrase, or open the wallet you already have.
   Choose the new network. If a phrase has several old addresses, the wallet finds them,
   also those that older wallets made in another way.
2. You see your balance, and **Protect your account** next to it. Open it.
3. **Save your backup.** Choose a password with at least 12 characters. The wallet writes
   your new keys, encrypted, to a file. Keep a second copy of it in another place.
4. **Check that it opens.** Choose the file you just saved and enter its password.
5. **Protect account.** The page shows the cost and what stays in your account. Afterwards you
   can send, swap and use sites as before.

You can stop at any point and go on later, also after closing the wallet. It goes on with the
same keys and never pays twice. With several old accounts, do this once for each.

::: warning The new backup file is the only way back
Older backups, your old private key and your recovery phrase don't open the account
afterwards. If you lose the wallet and the file or its password, nobody can restore it.
:::

## On the command line

Use the [command-line wallet](/tools/xian-wallet-cli) or the
[Xian CLI](/tools/xian-cli) on your own computer. Both do the same.

```bash
xian-wallet --network NAME account upgrade --out my-new-keys
```

```bash
xian client wallet upgrade --node-url URL --chain-id CHAIN_ID --out my-new-keys
```

1. The command asks for your old key or phrase, and finds the address on the network. If
   a phrase has several old addresses, it lists them. Choose one with `--address`, and use
   a new folder for each.
2. Choose a password with at least 12 characters. The command writes your new keys,
   encrypted, to `my-new-keys/master.json` and opens the file once to check it.
3. **Copy the folder to a second place**, for example a USB stick. Then confirm. Your old key
   signs the new keys, and the network registers them.
4. Wait for `completed`. From then on only the new keys work.

If the command stops at any point, run it again with the same folder. It goes on with the
same keys and never pays twice.

::: warning Keep the folder and the password
Your old key and phrase are worth nothing after the upgrade. If you lose the new keys or
their password, nobody can restore them.
:::

## If it does not work

| What you read | What it means |
| --- | --- |
| The address is not listed | The snapshot had no balance for it, or it was below the limits above. Check whether you used the right key. |
| Too little XIAN | The address can't pay the 8.192 XIAN. A wallet shows how much is missing and your address, so that somebody can send it. |
| The address already has new keys | It was upgraded before. Use the folder from that time, or open that backup file in the wallet under **Settings → Encrypted backup**. If you did not do it, somebody else has your old key. |
| The upgrade of old addresses is closed | The year is over. |

## After the year

The validators close the upgrade with a [state patch](/concepts/governance). Nothing
closes on its own, but don't rely on extra time. Your funds stay visible at your address
after that, but you can't move them any more. What happens to unclaimed funds is not decided yet.
The validators decide it after the closing.

Upgrade early. Until then your address still depends on your old Ed25519 key. Why
this matters: [Post-quantum security](/concepts/post-quantum-security).
