# Xian Browser Wallet

`xian-wallet-browser` is the self-custody Manifest V3 wallet for Chromium-based
browsers. It stores keys locally and exposes the Xian provider contract to
dapps.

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

## Install a Release

1. Download `xian-wallet-extension-X.Y.Z.zip` from the
   [GitHub releases page](https://github.com/xian-technology/xian-wallet-browser/releases).
2. Extract it.
3. Open `chrome://extensions`, enable **Developer mode**, and choose
   **Load unpacked**.
4. Select the extracted directory that contains `manifest.json`.

The extension needs Chrome or another Chromium browser, version 123 or newer.
Verify release provenance before importing a funded account.

For local development, [build from source](#build-from-source) with the matching
[JavaScript SDK](/tools/xian-js#packages).

## Initial Setup

The wallet can:

- create a mnemonic-backed wallet
- restore a 12- or 24-word mnemonic
- import a single 32-byte private-key seed
- open a backup file, of a whole wallet or of one account

It leads you from step to step:

1. Choose a password for this device.
2. Write down the recovery phrase of a new wallet, or enter what you have saved.
3. Enter the node address and the expected chain ID for a custom network.
   Get the ID from the network operator. If you skip network setup, add the
   details under **Settings → Networks** before signing.
4. If a restored account needs something before it can send, that opens by itself: new keys for an
   account from the old network, or the backup file of an account whose keys were changed.

The file of a single account needs a wallet to go into. Choose it at the start, create the wallet,
then open the file from Home. In a wallet you already have, use **Settings → Accounts → Open an
account from a file**.

The phrase restores all accounts made from it, here and in the other Xian wallets. Private
XIAN and accounts whose keys were changed are not part of it: they come back only from a
backup file, which you export under **Settings → Encrypted backup**. Private XIAN also needs its own
password again. The file opens in all three wallets. Importing it here replaces the accounts of
this wallet, and the password of the file becomes that of the wallet.

RPC endpoints must use HTTP or HTTPS. Remote plaintext HTTP endpoints require a per-preset opt-in. Prefer HTTPS for
anything outside a trusted local or private environment.

## Finding Your Way

The tabs at the bottom are **Home**, **Activity**, **Apps** and **Settings**.
Home shows your balance and your assets, with **Send**, **Receive**, **Swap**
and **Private** above them. Tap the account name at the top to switch accounts
and the network name to change networks.

**Apps** shows the sites your wallet is connected to, and below them the apps for Xian on
the network in use, such as SnakX and Xian DAO. Click one to open it in a new tab. An app
that has no address on this network is not in the list. Click **⋯** next to a connected
app to see what it may do and which requests it runs without asking. There you take back
such a permission or disconnect the app. **Disconnect all** is at the end of the page.

| Settings | What it holds |
| --- | --- |
| Wallet | accounts, names, contacts, staking, private XIAN |
| Backup | recovery phrase, private key, encrypted backup |
| Security | auto-lock, change keys |
| Network | networks, block explorer |
| Preferences | currency, light or dark appearance, popup or side panel |

Each account has its own small pattern, made from its address. It helps you tell
accounts apart. Always compare the address itself before you send.

## Your Balance in Another Currency

Click the XIAN balance on Home to see it in your currency, and click again to go back.
Choose the currency in **Settings → Currency**.

The price comes from the DEX of your network. Under **Settings → Networks**, edit the
network and enter its **Dollar token**: the contract of a token worth one US dollar
that has a pool with XIAN. Only use a token you trust, because anyone can create
one with a similar name. The built-in local network cannot be edited, so add your own
entry for it. Without a dollar token or a pool, the balance stays in XIAN and the
wallet says why.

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
- **Your own name.** After you set a primary name, the wallet shows it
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

Select a name to change it:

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

## Main Workflows

For native XIAN, **Max** reserves the entire chi budget on paid networks.
On free networks it can use the whole balance. If the wallet cannot
confirm the fee policy, try **Max** again after reconnecting.

For a contract call, enter a manual chi limit as a positive whole number
such as `50000`. Exponent notation such as `5e4` is invalid. If you edit a
transfer or call while the wallet estimates its fee, request a new review.

Check the chain ID saved in your network profile, including when using a
local proxy. Receive and account operations check that the RPC reports
the expected chain ID.

- create, restore, lock, and unlock wallets
- derive multiple accounts from a mnemonic
- send tokens and review indexed activity
- manage assets, contacts, and network presets
- connect dapps and approve connection, signing, and transaction requests
- switch configured networks after explicit approval
- export and restore encrypted backups

Dapp transaction requests return `rejected`, `pending`, or `committed`.
A pending request includes the signed transaction hash even if the reply was
lost. The wallet protects that account's nonce across restarts while the
submission is unresolved. Use the hash to check execution. A committed receipt
has its own `success` field.

Wallet activity can show local submissions while indexed history catches up.
Each submission stays with the account and network it used, even if you
switch accounts or networks while the result is pending.

The wallet checks the configured chain ID against the node before signing.
For older presets without an ID, confirm and save the expected ID first.
The same RPC URL can serve different chains. Reusing both the URL and ID
after a network reset cannot be detected by this check alone. Older Activity
entries marked **Chain unknown** have no explorer link. Check the original network
before looking up the hash.

The [simulation fee fields](/api/dry-runs#reading-the-fee-policy) show how
much the call would cost. Even on a free network, the call must fit the
chi limit. Private payments use a separate fee workflow.

Private payment errors explain recognized issues without displaying raw node
responses. If the wallet cannot confirm the outcome, check the payment status
before trying again. A lost reply can follow a successful submission.

For a direct wallet send, the wallet records the submitted hash before it
waits for execution. If receipt lookup times out, Activity keeps the hash
and shows the send as pending. The wallet closes the unresolved review
to prevent a second submission. Check the original hash in Activity
before starting a fresh review.

Approval requests are bound to the displayed account, chain ID, network
preset, and RPC endpoint. If that context changes before approval, the wallet
rejects the request.

Retries of a pending request share one review. After a restart, the wallet
reopens only reviews that still have a waiting request. If saving a site
trust rule fails after submission, the site still receives the transaction
result. You may need to approve the next call.

Simple token sends normalize a 64-hex public-key recipient to lowercase before
review. Named contract recipients remain unchanged. The reviewed account,
network, chain, and RPC remain bound through asynchronous verification and
signing; switching them requires a fresh review, including changes made in
another wallet window. Generic contract-call arguments remain exact.

Transaction approval previews preserve decimals, large integers and bytes using the SDK's `__fixed__`, `__big_int__` and `__bytes__` JSON wrappers. These let you inspect the
exact values in nested arguments without rounding large integers.

Transaction approvals show every argument exactly, not a summary. Text that
contains invisible or text-direction characters (zero-width, bidi overrides,
control characters) is shown with each such character replaced by a
`[U+XXXX]` marker, together with a warning, so the reviewed text matches the
bytes being signed. Message-signing approvals use the same rendering.

The chi limit is estimated before the approval is shown and displayed with its
XIAN cost; the wallet supplies the simulated chi plus the
[SDK margin](/concepts/chi#estimate-before-submission), usually 2 chi. If estimation fails, the approval shows `Not estimated` as a warning. A transaction that runs out of
chi because the chain state changed after the estimate is shown as a failure
that says so; review it and try again.

When a supplied limit substantially exceeds the estimate, the approval shows
the extra fee from charging half of unused chi. For a limit you entered, the
review screen offers **Use estimate**. A dapp-supplied limit is shown for review
without changing the dapp's request.

Temporary auto-approval rules can be scoped to a site, account, network,
method, contract, function, and exact arguments. Broad function rules allow
arguments to change and therefore require separate confirmation. Every rule
carries a chi cap taken from the approved transaction; a rule cannot be created
without one. Review and revoke saved rules from the connected-apps view.

Each site may have at most one pending connect request and three other pending
approvals at a time. Further requests fail immediately with provider error
`-32002` until the user resolves a pending one.

Auto-lock is extended only by user activity in the wallet and by approvals the
user resolves. Dapp requests and the wallet's own background polling do not
keep an unlocked wallet open.

## Dapp Integration

Dapps should use `@xian-tech/provider` rather than depending on extension
internals:

```ts
import { InjectedXianWallet } from "@xian-tech/provider";

const wallet = await InjectedXianWallet.waitForInjected({ timeoutMs: 1_000 });
const accounts = wallet ? await wallet.connect() : [];
```

The provider supports account discovery, prepared and intent-based
transactions, chain switching, watched assets, message signing, and provider
events.
If an approved `sendCall` times out waiting for a receipt, the provider
returns the observed admission and transaction hash with `finalized: false`.
When a dapp supplies an expected sender, the wallet checks it against the
active account before opening an approval or applying an auto-approval rule.

## Build From Source

The wallet consumes a sibling `xian-js` checkout:

```bash
cd ../xian-js
npm install
npm run build

cd ../xian-wallet-browser
npm install
npm run validate
npm run build --workspace xian-wallet-extension
```

Load `apps/wallet-extension/dist/` as an unpacked extension.

## Security Boundaries

- seed phrases and private keys should never leave the wallet approval flow
- dapps receive accounts and approved signatures, not raw secrets
- network and account changes invalidate mismatched pending approvals
- locking invalidates pending session operations; a delayed session read or
  save cannot restore the unlocked state
- use a separate low-value account when testing untrusted dapps

## Private XIAN

Choose **Send privately** from the native XIAN **Send** screen or **Receive privately** from **Receive**. The extension opens a wallet-owned page for that action. **Private** on the home screen and **Settings → Private XIAN** open the balance, the backup, **Add XIAN** and **Withdraw XIAN**.

### Set up and receive

1. Select the network and choose **Turn on private XIAN**. The wallet reads the chain, the pool and the first block from the node you selected. That node could hide payments or make them up, so use your own or one you trust.
2. Choose **Create private wallet**, set its password and use **Save encrypted backup**. Keep the backup and its password in separate places.
3. Under **Receive privately**, select **Create one-time invoice**. **Save invoice (.xmi)** saves the complete invoice, and **Copy invoice** copies its text. Give it to one payer and create a new invoice for the next payment.

### Fund, pay and withdraw

- **Add XIAN** moves XIAN from your public account to your private balance in two steps. Step 1 permits the pool to take exactly this amount, and step 2 adds it. Each step has its own fee and confirmation. If you stop after step 1, enter the same amount to go on, or choose **Stop and remove the permission**.
- **Send privately** pays a one-time invoice. Paste it or open the invoice file (.xmi), then check the amount, the receiver and the highest fee. You can compare the invoice fingerprint with the receiver over another channel.
- **Withdraw XIAN** moves XIAN to a public account: your own when you leave the field empty. The amount and the account are public.
- **Show balance** scans the committed notes. A payment or withdrawal needs at least 100 notes in the pool.
- **Prepare for spending** appears when your private XIAN is one single piece. A payment always uses two pieces, so the wallet adds an empty second one. It costs only the network fee. The balance also shows the largest amount one payment can move.

The wallet fills in the usual fee limit of each step and shows it in XIAN before you confirm. **Fee limit** changes it. The wallet checks the limit against the chain’s current `max_tx_chi`, and it checks that the public account can pay before it builds the payment. You usually pay a little less than the limit, because the chain also charges half of the unused chi. Requests from sites must name a fee limit for calls of the pool and for its permission. [Chi costs](/reference/chi-costs#native-private-payments)

### Interrupted payments and recovery

If the app or the network stops during a payment, open **Private XIAN** again and choose **Check transaction**. The wallet looks up the saved transaction and can send the same signed bytes again. Wait for the result before you make another payment. If your node keeps rejecting the transaction, keep a full wallet backup and the transaction hash for diagnosis.

To restore on a new device, select the same network, turn private XIAN on and choose **Restore an existing wallet**. The backup of one wallet opens in the browser, mobile and terminal wallet. Choose **Show balance** to find the XIAN you received since the backup. While the node is offline, **Use a profile from the node operator** restores with the network profile (JSON) of your node operator. A full wallet backup also contains your private wallets. [Private XIAN payments](/concepts/private-xian)

## Approving Requests

When a site asks for a connection, signature or transaction, the approve button
becomes active half a second after the request appears. A site therefore cannot
place an approval under a click that you were already making.

A request to pay or cancel a [treasury payout](/concepts/governance#payouts-from-the-treasury)
shows the amount, the token and the full recipient, read from the network. If they can't be
read, the request says so. The wallet asks every time, whatever auto-approval rules a site has.

## Password Protection and Recovery

Local vaults and encrypted backup exports use AES-256-GCM with salted
PBKDF2-HMAC-SHA256 at 600,000 iterations. Imports accept work factors from
600,000 through 2,000,000 and validate the 16-byte salt, 12-byte nonce, and
minimum authenticated ciphertext size before deriving a key.

A wallet needs a password of at least 12 characters. Use a strong, unique one: whoever has the
vault or backup file can try passwords offline. Encrypted backups use version 3 when
they include changed account keys and version 2 otherwise.

Mnemonic accounts use the same indexed derivation as the mobile wallet,
Python's `Wallet.from_mnemonic(phrase, account_index=n)`, and
`HDWallet(phrase).get_wallet(account_index=n)`. The same phrase and index restore
the same address. Record the account index with your recovery material; see
[mnemonic accounts and recovery](/tools/xian-py#mnemonic-accounts-and-recovery).

## Interrupted approvals

An approval can execute once. Overlapping approve, reject, and dismiss requests
share an execution claim. The extension stores that claim before execution and
stores the signed transaction identity before broadcast.

After an interrupted execution, the same request is not signed again. A
`SubmissionInterruptedError` reports the known `txHash`, when available, and
`submissionMayHaveOccurred` in its error data. Check that transaction before
starting a replacement request. An interruption is not evidence that a transfer
failed. Wallet integrations using a custom persistent store should implement
`claimApprovalExecution` atomically and use one controller authority for that
store.

Custom `WalletController` stores can implement
`replaceState(expected, next)` for atomic comparison and replacement.
The official extension store implements this operation.

Provider requests and result polling are bound to the browser-reported page
origin. Wallet management and approval controls are accepted only from the
extension’s packaged popup and approval pages.


## Related Pages

- [xian-js](/tools/xian-js)
- [Wallet app](/tools/xian-wallet-app)
- [Source repository](https://github.com/xian-technology/xian-wallet-browser)
