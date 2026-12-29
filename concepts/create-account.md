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

You can do this without a connection. Your address follows from the twelve words, so you can
share it before the wallet, or the network, has ever heard of it. What somebody sends there
is yours as soon as you are online. Until then the wallet notes that the network has not
checked the address yet. An account that was made from a private key only shows its address
after the first contact.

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
- If somebody may have seen them, [act at once](#if-somebody-saw-your-words).
- Add as many accounts as you like. The same words bring them back.
- [Private XIAN](/concepts/private-xian) and an account whose keys were changed also need
  their backup file. The wallet tells you when you save one. A backup file of the whole wallet
  opens in all three wallets. Only the browser and mobile wallets take private XIAN from it.

## If somebody saw your words

Whoever knows your words can send from **all** accounts that come from them. The safe way is a
new wallet with new words:

1. Create it on another device or in another browser profile, because each wallet app holds
   one set of words. Write down its words and copy its address.
2. Send everything there from each of your accounts. Leave nothing behind that you need:
   tokens, NFTs, names and your stake belong to the old address.

If one account has to keep its address, give it other keys. In the browser and mobile wallet,
open **Settings → Change keys** with this account in use. In the terminal, use
[`account change-keys`](/tools/xian-wallet-cli#approve-offline-and-change-keys).

1. Save the backup file with the new keys and give it a password of its own.
2. Let the wallet open the file once. It sends nothing before.
3. Confirm the price. It is 8.192 XIAN and comes out of the balance of this account.

The account keeps its name, its address and everything it holds. From then on:

- Your twelve words alone no longer open this account. Another device needs the words **and**
  the backup file. Without the file and its password, nobody can bring the account back.
- Your other accounts from the same words stay open to whoever knows them. Each one needs
  this step of its own.
- A second wallet with the same words says that the keys were changed. Open the backup file
  there, and it can send again.
- To change the keys once more, you need the backup file. In the browser wallet this is again
  **Settings → Change keys**, in the mobile wallet **Settings → Hybrid account keys**.

An account that never sent anything can't get other keys yet, because the network doesn't know
its first ones. Use a new wallet for it.

If your wallet says that the keys were changed and it wasn't you, somebody else has your words and
now controls this account. Send everything from your other accounts to a new wallet at once.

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
| "The keys of this account were changed" | You or somebody with your words gave the account [other keys](#if-somebody-saw-your-words). Open the backup file from then. |
| No address for an imported private key | The network requires new accounts and does not know this key. Add an account in the wallet. |
| The network says something else than before | Your address stays. Use another node before you send, because this one may be wrong. |

How this works inside the network: [Account security](/concepts/account-security#the-first-transaction).
