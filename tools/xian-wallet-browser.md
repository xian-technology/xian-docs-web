# Xian Browser Wallet

`xian-wallet-browser` is the self-custody Manifest V3 wallet for Chromium-based
browsers. It stores keys locally and exposes the Xian provider contract to
dapps.


On a network with the account registry, the wallet can enroll an existing
account, rotate its keys, or recover it. Rotation and recovery require the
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

Verify release provenance before importing a funded account.

For the V2 chain, build the wallet from current source with the
[V2 JavaScript SDK](/tools/xian-js#packages). Check the SDK revision when using a release build.

## Initial Setup

The wallet can:

- create a mnemonic-backed wallet
- restore a 12- or 24-word mnemonic
- import a single 32-byte private-key seed

Set a wallet password, record the recovery phrase offline, and verify the
active network before receiving or sending funds. The built-in local preset
targets loopback endpoints; add an explicit preset for any other network.

RPC endpoints must use HTTP or HTTPS. Remote plaintext HTTP endpoints require a per-preset opt-in. Prefer HTTPS for
anything outside a trusted local or private environment.

## Main Workflows

- create, restore, lock, and unlock wallets
- derive multiple accounts from a mnemonic
- send tokens and review indexed activity
- manage assets, contacts, and network presets
- connect dapps and approve connection, signing, and transaction requests
- switch configured networks after explicit approval
- export and restore encrypted backups
- keep shielded wallet snapshots with wallet backups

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

Open **Home → Private XIAN** in the extension. The wallet opens a dedicated extension page for payment review. Private payments start disabled on every network. Choose **Validating node profile**, paste the operator profile obtained through your trusted channel and select **Verify and enable**. The profile names the exact RPC endpoint, chain, genesis pool ID and the hash of block one. Use your own validating node or a validator service you explicitly trust over HTTPS. The node supplies complete committed note and spent-serial history. The client rechecks the chain and block around each scan. An optional fixed height and application hash provide an additional checkpoint. The client trusts the validator's application query answers.

Choose **Create private wallet** and save its encrypted backup and the network profile. Its password protects spending and note recovery independently of the public account. **Restore offline with this profile** authenticates a backup on the device without contacting the chain. After reconnecting, select **Check finalized balance** to rediscover receipts. A full wallet backup includes the private profiles and encrypted private backups. Keep both passwords.

If the connection drops after approval, reopen **Private XIAN** and select **Check or resubmit approved transaction**. The wallet verifies the original transaction hash with the configured validator. If the node has no receipt, the wallet resubmits the same signed bytes and fee budget. It keeps new payments disabled until the validator returns a final receipt. Keep the full wallet backup and an indexed validating node available for this recovery.

Use **New one-time invoice** for each receipt. Copy the entire invoice. Choose **Set exact deposit allowance** to authorize the pool for the exact XIAN to deposit. Review its own chi budget, confirm, and wait for its receipt. Enter zero to revoke a leftover allowance. Then choose **Deposit** and leave the recipient empty for your own private wallet. Choose **Pay** to send privately to a fresh invoice, or **Withdraw** to pay a public 64-character XIAN account. Enter XIAN as a decimal with up to eight fractional digits and an explicit maximum chi budget. Review the destination, amount, network and public fee payer before confirming. A submitted transaction can still be awaiting consensus. Check its final receipt and sync the private balance before spending a received output.

The MatRiCT suite needs two eligible input notes and a 100-note pool for a private spend. The public fee payer and transaction size remain visible. An invoice is larger than a normal account address and must be shared intact. Previously exported shielded snapshots are available under **Security** or **Settings** for archive import/export and applicable historical lookups. They cannot fund this pool or authorize new legacy actions.

## Password Protection and Recovery

Local vaults and encrypted backup exports use AES-256-GCM with salted
PBKDF2-HMAC-SHA256 at 600,000 iterations. Imports accept work factors from
250,000 through 2,000,000 and validate the 16-byte salt, 12-byte nonce, and
minimum authenticated ciphertext size before deriving a key.

Historical shielded snapshots with version 3 ML-KEM note delivery can be
imported, stored in an encrypted wallet backup and exported again. Finding
later receipts for that format requires a full scan of encrypted outputs. The
wallet shows this requirement when a snapshot has no indexed history hint.

Password unlock verifies the encrypted account keys, mnemonic and shielded
snapshots before saving a replacement wallet state. A wrong password or
unreadable stored secret leaves the record intact. If the stored wallet changes
during unlock, the wallet refuses to overwrite it and asks you to retry.

Use a strong, unique wallet password. Exported backup files retain their
original parameters until another backup is exported; encrypted backups remain
version 2.

Mnemonic accounts use the same indexed derivation as the mobile wallet,
Python's `Wallet.from_mnemonic(phrase, account_index=n)`, and
`HDWallet(phrase).get_wallet(account_index=n)`. The same phrase and index restore
the same address. Record the account index with your recovery material; see
[mnemonic accounts and recovery](/tools/xian-py#mnemonic-accounts-and-recovery).

## Related Pages

- [xian-js](/tools/xian-js)
- [Mobile Wallet](/tools/xian-wallet-mobile)
- [Source repository](https://github.com/xian-technology/xian-wallet-browser)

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
