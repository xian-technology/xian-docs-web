---
description: Create a Xian account in the browser wallet, the mobile wallet or the terminal. It is free and can receive XIAN at once.
---

# Create an Account

**A new account is free and ready at once.** You install a wallet, write down twelve words
and see your address. There is nothing to register and nothing to pay. You need XIAN only
to send something, for the fee of that transaction.

## In a wallet

1. Install the [browser wallet](/tools/xian-wallet-browser#install-a-release) or the
   [mobile wallet](/tools/xian-wallet-mobile#install-or-build).
2. Choose to create a new wallet and set a password with at least 12 characters.
3. **Write down the twelve words** and keep them where nobody else finds them.
4. Choose your network. **Receive** shows your address and its QR code.

Send XIAN to this address, or give it to somebody who wants to pay you. After that,
**Send** works, the first time like every other time.

If the wallet has never reached the network, it says **Waiting for the network** instead of an
address. The address appears by itself after the first contact, and later also without a
connection.

## In a terminal

With the [wallet CLI](/tools/xian-wallet-cli):

```sh
xian-wallet account create primary
xian-wallet account backup primary --out primary.backup.json
xian-wallet receive primary --qr
```

## The twelve words

The same words give the same accounts in all three wallets. To move to another device,
install a wallet there and restore the words.

- Whoever has the words has your XIAN. Nobody from Xian ever asks for them.
- If somebody may have seen them, create a new wallet and send everything there.
- Add as many accounts as you like. The same words bring them back.
- [Private XIAN](/concepts/private-xian) and an account whose keys were changed also need
  their backup file. The wallet tells you when you save one.

## Your address on another network

Networks with [strict accounts](/concepts/account-security) and older networks use different
addresses for the same words. The wallet asks the network and shows the address that works
there. So look at **Receive** again after you change the network, and never reuse an address
from another one.

## When something is different

| What you see | What it means |
| --- | --- |
| **Protect your account** | This address comes from the old network. [Give it new keys once](/concepts/move-old-xian). |
| "Account 1 (new)" next to "Account 1" | The network took over your old address. The new one belongs to the same words, and both are yours. |
| A site can't get a permission or a payment signed | The network does not know the keys of your account yet. Send something first, then try again. |
| No address for an imported private key | The network requires new accounts and does not know this key. Add an account in the wallet. |
| The network says something else than before | Your address stays. Use another node before you send, because this one may be wrong. |

How this works inside the network: [Account security](/concepts/account-security#the-first-transaction).
