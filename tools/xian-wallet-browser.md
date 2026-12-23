# Xian Browser Wallet

`xian-wallet-browser` is the self-custody Manifest V3 wallet for Chromium-based
browsers. It stores keys locally and exposes the Xian provider contract to
dapps.

In **Settings → Hybrid account keys**, create a hybrid account for a strict network. Fund the
displayed address for registration, check the committed record and activate
the account before accepting payments. Enrollment of an existing address
requires an open v1 enrollment window. Rotation and recovery require the
current recovery credential or master. Save the replacement master with a
password of at least 12 characters and reopen it before submitting the transition.
Confirm the committed account record and keep the encrypted master offline.
[Account security](/concepts/account-security)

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

Set a wallet password, record the recovery phrase offline, and verify the
active network before receiving or sending funds. The built-in local preset
targets loopback endpoints; add an explicit preset for any other network.

The phrase restores the accounts derived from it. Hybrid accounts and
private XIAN are not part of it: they come back only from a backup file, which you
export under **Settings → Encrypted backup**. Private XIAN also needs its own
password again.

RPC endpoints must use HTTP or HTTPS. Remote plaintext HTTP endpoints require a per-preset opt-in. Prefer HTTPS for
anything outside a trusted local or private environment.

## Finding Your Way

The tabs at the bottom are **Home**, **Activity**, **Apps** and **Settings**.
Home shows your balance and your assets, with **Send**, **Receive**, **Swap**
and **Private** above them. Tap the account name at the top to switch accounts
and the network name to change networks.

| Settings | What it holds |
| --- | --- |
| Wallet | accounts, names, contacts, private XIAN |
| Backup | recovery phrase, private key, encrypted backup |
| Security | auto-lock, hybrid account keys |
| Network | networks, block explorer |
| Preferences | light or dark appearance, popup or side panel |

Each account has its own small pattern, made from its address. It helps you tell
accounts apart. Always compare the address itself before you send.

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
expires. **Receive** leads there too, and shows your primary name once you have one.

1. **Get a name.** Type a name and choose **Look up**. For a free name the wallet
   shows the price, the period, the date it is yours until and your balance.
2. **Approve the price.** The registry may then take exactly this amount from your
   account. If you allowed it before, this step is left out.
3. **Review and register.** The review shows the network fee. The approval and the
   registration each cost one.

A new or renewed period starts with the next block. Until then the wallet holds back
further changes to that name; this takes a few seconds.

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

## Main Workflows

Check the chain ID saved in your network profile, including when using a
local proxy. Receive and account operations check that the RPC reports
the expected chain ID.

- create, restore, lock, and unlock wallets
- derive multiple accounts from a mnemonic
- send tokens and review indexed activity
- manage assets, contacts, and network presets
- connect dapps and approve connection, signing, and transaction requests

Dapp transaction requests return `rejected`, `pending`, or `committed`.
A pending request includes the signed transaction hash even if the reply was
lost. The wallet protects that account's nonce across restarts while the
submission is unresolved. Use the hash to check execution. A committed receipt
has its own `success` field.
- switch configured networks after explicit approval
- export and restore encrypted backups

Wallet activity can show local submissions while indexed history catches up.
Each submission stays with the account and network it used, even if you
switch accounts or networks while the result is pending.
For a direct wallet send, the wallet records the submitted hash before it
waits for execution. If receipt lookup times out, Activity keeps the hash
and shows the send as pending. The wallet closes the unresolved review
to prevent a second submission. Check the original hash in Activity
before starting a fresh review.

Approval requests are bound to the displayed account, chain ID, network
preset, and RPC endpoint. If that context changes before approval, the wallet
rejects the request.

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
XIAN cost; the wallet supplies the simulated chi plus a fixed 2-chi margin. If
estimation fails,
the approval shows `Not estimated` as a warning. A transaction that runs out of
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

Choose **Send privately** from the native XIAN **Send** screen or **Receive privately** from **Receive**. The extension opens a wallet-owned page for that action. **Settings → Private XIAN** opens funding, balance and backup controls.

### Set up and receive

1. On first use, paste the network profile obtained from your trusted node operator and choose **Verify and enable**. It binds the RPC endpoint, chain, genesis pool and block-one hash. The node supplies committed note and spent-serial history. Use your own synchronized validator or a service you trust over HTTPS. An optional height and application hash provide a fixed checkpoint.
2. Choose **Create private wallet**, set its password and use **Save encrypted backup**. Keep the backup, its password and the original network profile available for recovery.
3. Under **Receive privately**, select **Create one-time invoice**. **Save invoice (.xmi)** exports the complete invoice for another wallet. You can also copy the text. Share it directly with one payer and create a fresh invoice for the next payment.

### Fund, pay and withdraw

- **Add XIAN** moves funds from a public account into the private wallet. Set the exact public allowance and confirm it separately. After its successful receipt, review the deposit for the same amount. If you already approved that amount, choose **Use existing exact allowance** to check it. A zero allowance revokes unused permission.
- **Send privately** spends private XIAN to a one-time invoice. Paste the complete invoice or use **Open invoice (.xmi)**. Check the amount, destination, chain, public fee payer and maximum fee budget before confirming. You can compare the invoice fingerprint with the recipient through a second channel.
- **Withdraw XIAN** pays a public XIAN address. Both the payout and destination become visible on-chain.
- **Check finalized balance** scans the committed notes and spent serials. A private spend requires two eligible notes and at least 100 enrolled notes in the pool.

Enter the maximum chi you authorize for each deposit, private payment or withdrawal. The wallet verifies it against the selected chain’s current `max_tx_chi` before signing. Generic transaction requests from apps must supply an explicit budget for these pool calls and for granting the pool an allowance. In the private wallet screen you can ask the validating node to estimate a public allowance or revocation. That request shares the fee payer, pool and allowance amount with the node before signing. Under the paid fee policy the chain charges for execution and half of unused chi. [Chi costs](/reference/chi-costs#native-private-payments)

### Interrupted payments and recovery

If confirmation is interrupted, reopen **Manage private XIAN** and use **Check or resubmit approved transaction**. The wallet checks the saved hash and can replay the exact signed transaction. Wait for its execution receipt before making a replacement payment. If the validating node keeps rejecting an unresolved transaction, keep the full wallet backup and the public transaction hash for diagnosis.

On a fresh installation, **Restore offline with this profile** opens an encrypted private backup using its password. Reconnect to the trusted validating node and check the finalized balance to find received XIAN. A full wallet backup also retains configured private profiles and their encrypted backups. [Private XIAN payments](/concepts/private-xian)

## Approving Requests

When a site asks for a connection, signature or transaction, the approve button
becomes active half a second after the request appears. A site therefore cannot
place an approval under a click that you were already making.

## Password Protection and Recovery

Local vaults and encrypted backup exports use AES-256-GCM with salted
PBKDF2-HMAC-SHA256 at 600,000 iterations. Imports accept work factors from
600,000 through 2,000,000 and validate the 16-byte salt, 12-byte nonce, and
minimum authenticated ciphertext size before deriving a key.

A new wallet needs a password of at least 12 characters. Wallets and backups
created earlier keep their password. Use a strong, unique one: whoever has the
vault or backup file can try passwords offline. Encrypted backups use version 3 when
they include hybrid account custody data and version 2 otherwise.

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
- [Mobile Wallet](/tools/xian-wallet-mobile)
- [Source repository](https://github.com/xian-technology/xian-wallet-browser)
