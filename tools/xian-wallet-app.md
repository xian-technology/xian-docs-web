# Xian Wallet for Phones and Desktops

Xian Wallet runs on Android, iOS, Windows, macOS and Linux. It signs transactions
on your device. The desktop app uses the same screens as the phone app in a
compact window. Each device has its own wallet and password.

A new account is free and works at once, on every network:
[Create an account](/concepts/create-account).

An account from the old network needs new keys before it can send. The wallet shows
**Protect your account** for it: [Move your old XIAN](/concepts/move-old-xian#in-a-wallet).

If somebody may have seen your twelve words, create a new wallet and send everything there.
To keep the address of one account, give it other keys under **Settings → Change keys**. You
need no old backup file for it. Afterwards your words alone no longer open this account, only
together with the new backup file: [If somebody saw your
words](/concepts/create-account#if-somebody-saw-your-words).

An account that already has a backup file, for example from **Protect your account** or from an
earlier change, gets other keys in the same place. The last step asks for that file. More about it:
[Account security](/concepts/account-security).

## Install or Build

[Get the wallet](https://xian.technology/use#wallets) or choose a file from
the [latest GitHub release](https://github.com/xian-technology/xian-wallet-app/releases/latest).

| System | Download |
| --- | --- |
| Android | [Signed APK](https://xian.technology/download/android-wallet) |
| Windows x64 | [Installer (.exe)](https://xian.technology/download/windows-wallet) |
| macOS 14 or later, Apple Silicon or Intel | [Universal disk image (.dmg)](https://xian.technology/download/macos-wallet) |
| Linux x64 | [Debian package (.deb)](https://xian.technology/download/linux-wallet-deb) for Debian, Ubuntu and Linux Mint, or [AppImage](https://xian.technology/download/linux-wallet) |

On Android, choose the signed `.apk` file. Its name ends in `-android.apk`
from version 0.10.0 onward. Older releases also list an Expo export archive
for developers. Android cannot install that archive.

::: warning Desktop signing
The Windows installer and Linux packages are unsigned. The macOS app has an
ad hoc signature and is not notarized. Windows or macOS may warn you or
block installation. If you cannot verify the publisher, stop before
installing or importing a funded account.
:::

Compare your file's SHA-256 digest with its entry in `SHA256SUMS` from the
same release. Use `Get-FileHash` in Windows PowerShell, `shasum -a 256` on
macOS or `sha256sum` on Linux, followed by the path to the downloaded file.
A match checks the contents of the download. It cannot verify the publisher.

### Start the wallet on Linux

The packages need a system from 2024 or later, such as Ubuntu 24.04, Linux Mint 22 or
Debian 13. On these systems, open the Debian package and install it. The wallet then
appears in your application menu. You can also install it in a terminal:

```bash
sudo apt install ./xian-wallet-app-*-linux-x64.deb
```

The AppImage is for other systems and runs without installation. Nothing happens when you
open it until you allow the file to run. Do this in the file's properties, or in a terminal:

```bash
chmod +x xian-wallet-app-*-linux-x64.AppImage
./xian-wallet-app-*-linux-x64.AppImage
```

If the AppImage reports a problem with FUSE, add `--appimage-extract-and-run` to the
second command.

Version 0.9.0 does not open on some graphics drivers. In a terminal it reports
`Could not create GBM EGL display`. Start that version like this:

```bash
WEBKIT_DISABLE_DMABUF_RENDERER=1 ./xian-wallet-app-0.9.0-linux-x64.AppImage
```

With the Debian package, the command is `WEBKIT_DISABLE_DMABUF_RENDERER=1 xian-wallet`.

### Build from source

To build from source, install Node.js and check out
[`xian-wallet-app`](https://github.com/xian-technology/xian-wallet-app) and
[`xian-js`](https://github.com/xian-technology/xian-js) in the same parent folder.
Start in `xian-wallet-app` and build the [SDK](/tools/xian-js#packages) first.

```bash
cd ../xian-js
npm ci
npm run build

cd ../xian-wallet-app
npm ci
```

**Windows, macOS 14 or later, and Linux.** Install stable Rust and the
[Tauri 2 prerequisites](https://v2.tauri.app/start/prerequisites/) for your
operating system. Run `npm run desktop` to open the wallet or
`npm run desktop:build` to package it for the computer you're using.

**Android and iOS.** Use `npm run android` with Java 17 and an Android SDK
for a connected device or emulator. On macOS with Xcode and a simulator runtime,
use `npm run ios`. The app requires iOS 16.4 or later.

## First Start

Create a new wallet, or restore one from your recovery phrase, a private key or a backup file.
The wallet leads you from step to step:

1. Choose a password for this device.
2. Write down the recovery phrase of a new wallet, or enter what you have saved.
3. Enter the node address and the expected chain ID for a custom network.
   Get the ID from the network operator. If you skip network setup, add the
   details under **Settings → Networks** before signing.
4. If a restored account needs something before it can send, that opens by itself: new keys for an
   account from the old network, or the backup file of an account whose keys were changed.

The file of a single account needs a wallet to go into. Choose it at the start and create the
wallet. Then the wallet leads you to the page that opens the file. In a wallet you already have,
use **Settings → Accounts → Open an account from a file**.

### Bring your wallet to a computer

1. On the phone, open **Settings → Encrypted backup**. Choose a backup password,
   select **Export backup**, then **Save file**.
2. Transfer the encrypted JSON file to your computer. Keep its password separately.
3. In the desktop app, choose **I already have a wallet → Backup file**.
   Open the file, enter its password and choose **Import backup**. This password
   unlocks the desktop copy. The wallet on your phone stays as it was.

The file includes accounts, networks and assets. Contacts stay on the original
device. Changes to settings do not sync across devices. Keep a separate copy of
the backup and the password for any private XIAN wallet.

## Finding Your Way

The tabs at the bottom are **Home**, **Activity**, **Apps** and **Settings**.
Home shows your balance and your assets, with **Send**, **Receive**, **Swap**
and **Private** above them. Tap the account name at the top to switch accounts.
The network name beside it shows whether the node answers; tap it to refresh.
**Manage** next to Assets adds, hides and reorders tokens.

On desktop, use **⋯** next to an asset to send or hide it. In **Manage**, use
the arrows to move an asset up or down. Pages that support pull-to-refresh
have a **Refresh** button on desktop.

While the wallet is open, the node reports transfers to and from your address at
once: the balance changes by itself, and the wallet says what others sent you.
It also reads all balances when you return to it and every 30 seconds. In the
background and while locked it asks for nothing, so there is no notification then.
Tokens you hold without having added them appear under **Found on your address**.
Anyone can send you a token with any name, so add only those you expect.

**Apps** lists your connected sites and the Xian apps on this network, such as
SnakX and Xian DAO. Select one to open it in your browser.

To pair with a site, choose WalletConnect on the site and open **Apps** in the wallet.

- On a phone, choose **Scan code** and point the camera at the site's QR code.
- On desktop, choose **Connect**, then paste the WalletConnect URI or use
  **Choose QR image** to open a PNG or JPEG of the code. Select **Pair**.

Check the site and the permissions it requests before you approve the connection.

Tap **⋯** next to a connected app to see since when it is connected, what it may do and
which requests it runs without asking. There you take back such a permission or disconnect
the app. **Disconnect all** is at the end of the page.

If you connect to a site again, for example from another browser, the wallet
asks whether the new connection replaces the earlier one. Removing the wallet from
the device ends its connections.

| Settings | What it holds |
| --- | --- |
| Wallet | accounts, names, contacts, staking, private XIAN |
| Backup | recovery phrase, private key, encrypted backup |
| Security | auto-lock, change keys and biometric unlock on supported phones |
| Network | networks, block explorer |
| Preferences | light or dark appearance, position of the Home actions, currency |

Each account has its own small pattern, made from its address. It helps you tell
accounts apart. Always compare the address itself before you send.

The wallet locks itself after five minutes without use. **Settings → Auto-lock**
changes the time, from one minute to one hour, or switches it off. On a phone,
**Never** keeps the wallet open across restarts. On desktop you always need your
password when you start the app. **Settings → Lock wallet** locks it immediately.
On desktop you can also press `Ctrl+L` or `⌘L` on macOS.

**Receive** shows your address as a QR code and asks the node whether your wallet's
keys still control it. If the node cannot be reached, the code is shown with a notice
that the address is not checked.

## Your Balance in Another Currency

Tap the XIAN balance on Home to see it in your currency, and tap again to go back.
Choose the currency in **Settings → Currency**.

The price comes from the DEX of your network. Under **Settings → Networks**, edit the
network and enter its **Dollar token**: the contract of a token worth one US dollar
that has a pool with XIAN. Only use a token you trust, because anyone can create
one with a similar name. Without a dollar token or a pool, the balance stays in XIAN
and the wallet says why.

For other currencies than the dollar, the wallet asks `api.frankfurter.dev` for
the exchange rate of the European Central Bank, only while the balance is shown in
that currency. The service learns the currency and your IP address, not your account.
The amount is an estimate.

## Names and Pictures

On a network with the name registry `con_nameservice`, the wallet understands
[XSC-006 names](/smart-contracts/standards/xsc-0006):

- **Pay by name.** Enter a name such as `alice` under **To**. The review shows the
  name, its picture and the full account. The wallet looks the name up when you
  open the review and signs the account shown there, not the name.
- **Your own name.** After you set a primary name, **Home** shows it
  next to your address, together with its picture.
- **Pictures from NFTs.** A picture can be an NFT that is stored on the chain. It
  is shown only while the account owns that NFT. Pictures from
  the web are not loaded for other people, because that would show their server
  who is looking.

If nobody has the name, the wallet warns you before you can go on. If the node
gives no answer, the wallet says so and does not open the review. A name tells you
who registered it first, not who that person is, so compare the account.

## Your Names

**Settings → Names** lists the names of the account in use with the date each one
expires, or that it is yours forever. **Receive** leads there too, and shows your
primary name once you have one.

1. **Get a name.** Type a name and choose **Look up**. For a free name the wallet
   shows what 1 year and forever cost, and your balance. Choose one of them.
2. **Approve the price.** The registry may then take exactly this amount from your
   account. If you allowed it before, this step is left out.
3. **Review and register.** The review shows the network fee. The approval and the
   registration each cost one.

A new or renewed period starts with the next block. Until then the wallet holds back
further changes to that name; this takes a few seconds. A name bought forever is
ready at once and never needs a renewal. **Renew or keep forever** also turns a name
you have for a year into one forever, for the full price.

Tap a name to change it:

- **Use as my name** makes it your primary name, which wallets show instead of
  your address.
- **Picture** shows your NFTs whose picture is stored on the chain. Pick one, or
  enter another as `con_collection/token`. **Remove picture** takes it off the name;
  the NFT stays yours.
- **Renew** adds one more period to the time that is left. The wallet warns you
  during the last 30 days. After a name expires, anybody can register it.

If your node keeps no index, it cannot list your names. The wallet then shows your
primary name and the names it registered itself. Look up any other name of yours to
add it.

## Staking

**Settings → Staking** lends XIAN to a validator for a part of the network's fees. The page
shows what your stake is worth now, the rewards to collect, and what is on its way out
with the date on which it is free. **Home** reminds you once you can move it to your
wallet. [Stake your XIAN](/concepts/stake-xian) explains each step and the risks.

## Wallet Workflows

For native XIAN, **Max** reserves the entire chi budget on paid networks.
On free networks it can use the whole balance. If the wallet cannot
confirm the fee policy, try **Max** again after reconnecting.

- create or restore a mnemonic-backed wallet
- import a single private-key account
- lock and unlock with a password and optional biometrics on phones
- derive multiple mnemonic accounts
- receive and send tokens
- inspect balances and indexed activity
- trade through the configured DEX contracts
- manage network presets
- call contract methods through **Send → Contract call**
- connect WalletConnect dapps with explicit per-session scopes
- export and import encrypted wallet backups

All Xian wallets make the same accounts from the same phrase. Backups are
encrypted and re-encrypted for local storage on import.

**Activity** can show wallet submissions before they appear in indexed history.
**Pending** marks a submission with a hash whose admission or execution is
still unconfirmed. A refusal before execution or a failed committed receipt
appears as **Failed** in Activity. If a public transfer, swap or advanced call
loses its broadcast reply, the wallet checks its locally computed hash.
If the receipt is unavailable, the review stays pending with submission
disabled. Check Activity for the outcome. If another transaction is
needed, start a fresh review.
The wallet saves a pending private payment in Activity after signing and
before broadcast. If you resume it and recover its final receipt, Activity
updates the original account and network entry.

The wallet checks the configured chain ID against the node before signing.
For older presets without an ID, confirm and save the expected ID first.
The same RPC URL can serve different chains. Reusing both the URL and ID
after a network reset cannot be detected by this check alone. Older Activity
entries marked **Chain unknown** have no explorer link. Check the original network
before looking up the hash.

Transfer review shows the exact recipient, token, and amount used for the fee
estimate. For boolean arguments in **Contract call**, enter
`true` or `false`. Enter dates in UTC, as in `2026-12-31 23:59`, and durations in
seconds.

The [simulation fee fields](/api/dry-runs#reading-the-fee-policy) show how
much the call would cost. Even on a free network, the call must fit the
chi limit. Private payments use a separate fee workflow.

Private payment errors explain recognized issues without displaying raw node
responses. If the wallet cannot confirm the outcome, check the payment status
before trying again. A lost reply can follow a successful submission.

## Connect to a Local Node

Check the chain ID saved in your network profile, including when using a
local proxy. Receive and account operations check that the RPC reports
the expected chain ID.

`127.0.0.1` on a physical phone refers to the phone. Use an address reachable
from the device:

| Environment | Typical node host |
| --- | --- |
| desktop app on the node computer | `127.0.0.1` |
| iOS simulator | `127.0.0.1` |
| Android emulator | `10.0.2.2` |
| physical device | development machine's LAN address |

Start a [localnet](/node/malachite-localnet), record its RPC URL and chain ID,
and start the optional dashboard if you need explorer links. On Android,
substitute the emulator's host address for loopback. A physical phone needs a
deliberately exposed development replica or proxy on a trusted network.

RPC endpoints must use HTTP or HTTPS. Plain HTTP to a non-loopback host requires an explicit preset opt-in. Use it
only on a trusted local/private network; prefer HTTPS elsewhere.

## Security Model

- mnemonics and private keys are encrypted before persistent storage
- unlocked secret material exists only in process memory
- on desktop the unlocked session lasts only in memory. Phones keep a device-bound
  session key in secure storage
- invalid session records fail closed to the locked state
- by default the wallet locks after five minutes without use
- a phone wallet you lock yourself waits for a tap before it asks for your face or
  fingerprint
- the lock screen always offers the password, also when the face or fingerprint
  check does not appear
- locking invalidates pending session operations; a delayed session read or
  save cannot restore the unlocked state
- WalletConnect grants exactly the Xian scopes shown for approval and rechecks
  chain, method, and account on every request. If an intent includes
  `expectedSender`, it must match the signing account.
- If the app cannot read or save WalletConnect transaction records, it
  blocks both automatic and manually approved WalletConnect sends. Restore
  access to storage and check Activity before retrying. Ordinary wallet
  transfers remain available.
- simple sends normalize 64-hex public-key recipients before review; generic
  contract arguments stay exact, and WalletConnect rejects conflicting inner
  and session chain IDs
- send, advanced-transaction, and trade reviews are bound to the account and
  network/RPC that produced them; switching that context requires a fresh review
- connect and request dialogs show WalletConnect's domain verification for the
  calling site: verified domain, unverified (WalletConnect could not confirm
  the site), domain mismatch (the request came from a different site than the
  app claims) or known scam domain; treat anything but a verified domain with
  suspicion
- transaction requests show the chi limit before approval: the simulated chi
  plus the [SDK margin](/concepts/chi#estimate-before-submission), usually 2 chi,
  when the dapp did not set one (`Not estimated` if
  estimation fails)
- a transaction that runs out of chi because the chain state changed after the
  estimate is reported as such, so you can review it and try again
- an oversized chi limit shows the extra fee from charging half of unused chi
  inside the app's review or approval dialog; a manually entered limit offers
  **Use estimate**, while a dapp-supplied limit is preserved
- auto-approval rules always carry a chi cap; none is offered for a request
  without a chi limit
- a request to pay or cancel a
  [treasury payout](/concepts/governance#payouts-from-the-treasury) shows the
  amount, the token and the full recipient, read from the network, or says that
  they can't be read. The wallet asks every time, whatever auto-approval rules a site has
- invisible and text-direction characters in signed text are shown as
  `[U+XXXX]` markers with a warning
- external message signatures use a chain- and account-bound envelope

Record the recovery phrase offline. A device backup is not a substitute for
seed recovery material.

The phrase restores all accounts made from it, here and in the other Xian wallets. Private
XIAN and accounts whose keys were changed are not part of it: they come back only from a
backup file, from **Settings → Encrypted backup**. Private XIAN also needs its own password again. On Android and desktop the wallet asks where to save the
file. On iOS choose **Save to Files** in the share sheet. The file opens in all Xian wallets. Importing it here replaces
the accounts of this wallet, and the password of the file becomes that of the wallet.

## Validate a Checkout

```bash
npm run typecheck
npm run test
```

Exercise security-sensitive flows on a device or emulator before shipping a
build.

## Private XIAN

Choose **Send → Pay privately** to pay an invoice, or **Receive → Receive privately** to request a payment. **Private** on the home screen and **Settings → Private XIAN** open the balance, the backup, **Add XIAN** and **Withdraw XIAN**.

### Set up and receive

1. Select the network and choose **Turn on private XIAN**. The wallet reads the chain, the pool and the first block from the node you selected. That node could hide payments or make them up, so use your own or one you trust.
2. Choose **Create private wallet**, then **Save encrypted backup**. Keep the file and its password in separate places. The public account that pays the fees has its own backup.
3. In **Receive private XIAN**, choose **New invoice**. **Share invoice file** opens the share sheet on a phone or a save dialog on desktop. **Copy full invoice** copies its text. Give it to one payer and create a new invoice for the next payment.

### Fund, send and withdraw

- **Add XIAN** moves XIAN from your public account to your private balance in two steps. Step 1 permits the pool to take exactly this amount, and step 2 adds it. Each step has its own fee and confirmation. If you stop after step 1, enter the same amount to go on, or choose **Stop and remove the permission**.
- **Pay privately** pays a one-time invoice. Open the invoice file or paste the text, then check the amount, the receiver and the highest fee. You can compare the invoice fingerprint with the receiver over another channel. The wallet builds the payment on the device, in a prover without network access.
- **Withdraw XIAN** moves XIAN to a public account: your own when you leave the field empty. The amount and the account are public. A payment or withdrawal needs at least 100 notes in the pool.
- **Prepare for spending** appears when your private XIAN is one single piece. A payment always uses two pieces, so the wallet adds an empty second one. It costs only the network fee. The balance also shows the largest amount one payment can move.

The wallet fills in the usual fee limit of each step and shows it in XIAN before you confirm. **Fee limit** changes it. The wallet checks the limit against the chain’s current `max_tx_chi`, and it checks that the public account can pay before it builds the payment. You usually pay a little less than the limit, because the chain also charges half of the unused chi. [Chi costs](/reference/chi-costs#native-private-payments)

### Recover a balance or interrupted payment

If the app or the network stops during a payment, open **Private XIAN** again and choose **Check transaction**. The wallet looks up the saved transaction and can send the same signed bytes again. Wait for the result before you make another payment. If your node keeps rejecting the transaction, keep a full wallet backup and the transaction hash for diagnosis.

To restore on a new device, select the same network, turn private XIAN on and choose **Restore encrypted backup**. The private wallet backup opens in all Xian wallets. Choose **Show balance** to find the XIAN you received since the backup. While the node is offline, **Use a profile from the node operator** restores with the network profile (JSON) of your node operator. A full wallet backup also contains your private wallets. [Private XIAN payments](/concepts/private-xian)

## Password Protection and Recovery

Local vaults and encrypted backup exports use AES-256-GCM with salted
PBKDF2-HMAC-SHA256 at 600,000 iterations. Imports accept work factors from
600,000 through 2,000,000 and validate the 16-byte salt, 12-byte nonce, and
minimum authenticated ciphertext size before deriving a key.

A wallet needs a password of at least 12 characters. Use a strong, unique one: whoever has the
vault or backup file can try passwords offline. Encrypted backups use version 3 when
they include changed account keys and version 2 otherwise.

Mnemonic accounts use the same indexed derivation as the browser wallet,
Python's `Wallet.from_mnemonic(phrase, account_index=n)`, and
`HDWallet(phrase).get_wallet(account_index=n)`. The same phrase and index restore
the same address. Record the account index with your recovery material; see
[mnemonic accounts and recovery](/tools/xian-py#mnemonic-accounts-and-recovery).

## Related Pages

- [Browser Wallet](/tools/xian-wallet-browser)
- [xian-js](/tools/xian-js)
- [Source repository](https://github.com/xian-technology/xian-wallet-app)
