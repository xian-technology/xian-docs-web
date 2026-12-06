# Xian Mobile Wallet

`xian-wallet-mobile` is an Expo/React Native self-custody wallet for Android
and iOS. It signs transactions on-device using the authority selected by the
network and the account. It uses the Xian TypeScript client for node access.


On a network with the account registry, the wallet can enroll an existing
account, rotate its keys, or recover it. Rotation and recovery require the
current recovery credential or master. Save the replacement master with a
password of at least 12 characters and reopen it before submitting the transition.
Confirm the committed account record and keep the encrypted master offline.
[Account security](/concepts/account-security)

## Install or Build

Android release APKs are published on the
[GitHub releases page](https://github.com/xian-technology/xian-wallet-mobile/releases).
Verify the release source before installing and importing a funded account.

For local development, build the sibling SDK first:

```bash
cd ../xian-js
npm install
npm run build

cd ../xian-wallet-mobile
npm install
npm run start
npm run android   # connected device or emulator
npm run ios       # macOS with Xcode
```

Use Java 17 and an Android SDK for Android builds. The iOS app requires
iOS 16.4 or later. To build it locally, use macOS with Xcode and an installed
simulator runtime.

For the V2 chain, build the wallet from current source with the
[V2 JavaScript SDK](/tools/xian-js#packages). Check the SDK revision when using a release build.

## Wallet Workflows

- create or restore a mnemonic-backed wallet
- import a single private-key account
- lock and unlock with a password and optional biometrics
- derive multiple mnemonic accounts
- receive and send tokens
- inspect balances and indexed activity
- trade through the configured DEX contracts
- manage network presets
- call contract methods through the advanced transaction screen
- connect WalletConnect dapps with explicit per-session scopes
- export and import encrypted wallet backups

The browser and mobile wallets use compatible mnemonic derivation. Backups are
encrypted and re-encrypted for local storage on import.

## Connect to a Local Node

`127.0.0.1` on a physical phone refers to the phone. Use an address reachable
from the device:

| Environment | Typical node host |
| --- | --- |
| iOS simulator | `127.0.0.1` |
| Android emulator | `10.0.2.2` |
| physical device | development machine's LAN address |

Start the node, inspect its endpoints, and configure matching RPC, dashboard,
and chain-ID values in the wallet:

```bash
cd ../xian-stack
python3 ./scripts/backend.py start --no-bds-enabled --dashboard
python3 ./scripts/backend.py endpoints --no-bds-enabled --dashboard
```

RPC endpoints must use HTTP or HTTPS. Plain HTTP to a non-loopback host requires an explicit preset opt-in. Use it
only on a trusted local/private network; prefer HTTPS elsewhere.

## Security Model

- mnemonics and private keys are encrypted before persistent storage
- unlocked secret material exists only in process memory
- the secure-store session record contains wrapped session data, not raw keys
- invalid session records fail closed to the locked state
- locking invalidates pending session operations; a delayed session read or
  save cannot restore the unlocked state
- WalletConnect approves required Xian scopes only and rechecks chain, method,
  and account on every request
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
  plus a fixed 2-chi margin when the dapp did not set one (`Not estimated` if
  estimation fails)
- a transaction that runs out of chi because the chain state changed after the
  estimate is reported as such, so you can review it and try again
- an oversized chi limit shows the extra fee from charging half of unused chi
  inside the app's review or approval dialog; a manually entered limit offers
  **Use estimate**, while a dapp-supplied limit is preserved
- auto-approval rules always carry a chi cap; none is offered for a request
  without a chi limit
- invisible and text-direction characters in signed text are shown as
  `[U+XXXX]` markers with a warning
- external message signatures use a chain- and account-bound envelope

Record the recovery phrase offline. A device backup is not a substitute for
seed recovery material.

## Validate a Checkout

```bash
npm run typecheck
npm run test
```

Exercise security-sensitive flows on a device or emulator before shipping a
build.

## Private XIAN

Open **Home → Private XIAN** in the unlocked app. The wallet proves locally in a bundled WebView whose content policy disables network access. Private payments start disabled on every network. Choose **Validating node profile**, paste the operator profile obtained through your trusted channel and select **Verify and enable**. The profile names the exact RPC endpoint, chain, genesis pool ID and the hash of block one. Use your own validating node or a validator service you explicitly trust over HTTPS. The node supplies complete committed note and spent-serial history. The client rechecks the chain and block around each scan. An optional fixed height and application hash provide an additional checkpoint. The client trusts the validator's application query answers.

Choose **Create private wallet** and save its encrypted backup and the network profile. Its password protects spending and note recovery independently of the public account. **Restore offline with this profile** authenticates a backup on the device without contacting the chain. After reconnecting, select **Check finalized balance** to rediscover receipts. A full wallet backup includes the private profiles and encrypted private backups. Keep both passwords.

If the connection drops after approval, reopen **Private XIAN** and select **Check or resubmit approved transaction**. The wallet verifies the original transaction hash with the configured validator. If the node has no receipt, the wallet resubmits the same signed bytes and fee budget. It keeps new payments disabled until the validator returns a final receipt. Keep the full wallet backup and an indexed validating node available for this recovery.

Use **New one-time invoice** for each receipt. Copy the entire invoice. Choose **Set deposit allowance** to authorize the pool for the exact XIAN to deposit. Review its own chi budget, confirm, and wait for its receipt. Enter zero to revoke a leftover allowance. Then choose **Deposit** and leave the recipient empty for your own private wallet. Choose **Pay** and **Paste private invoice** to send privately to a fresh invoice. The review shows the complete, selectable destination in a scrollable field alongside the fee and confirmation. Choose **Withdraw** to pay a public 64-character XIAN account. Enter XIAN as a decimal with up to eight fractional digits and an explicit maximum chi budget. Review the destination, amount, network and public fee payer before confirming. A submitted transaction can still be awaiting consensus. Check its final receipt and sync the private balance before spending a received output.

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

Biometric unlock cannot perform password-based re-encryption. After a password
unlock replaces the encrypted vault, re-enable biometric unlock in Settings.
Use a strong,
unique wallet password. Exported backups retain their original parameters until
another backup is exported; encrypted backups remain version 2.

Mnemonic accounts use the same indexed derivation as the browser wallet,
Python's `Wallet.from_mnemonic(phrase, account_index=n)`, and
`HDWallet(phrase).get_wallet(account_index=n)`. The same phrase and index restore
the same address. Record the account index with your recovery material; see
[mnemonic accounts and recovery](/tools/xian-py#mnemonic-accounts-and-recovery).

## Related Pages

- [Browser Wallet](/tools/xian-wallet-browser)
- [xian-js](/tools/xian-js)
- [Source repository](https://github.com/xian-technology/xian-wallet-mobile)
