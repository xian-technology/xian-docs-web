# Private XIAN payments

Use the [`matrict` localnet profile](/node/malachite-localnet#start-with-the-experimental-private-pool)
for experimental private XIAN payments. Its genesis binds one pool to one
chain. The `standard` and `strict` profiles leave the pool disabled.

**Use test funds only.** Anonymity for linked receipts and spends with the
optimized prover awaits [independent review](https://github.com/xian-technology/xian-contracting/blob/main/packages/xian-matrict/INDEPENDENT_REVIEW.md).

## Send and receive private XIAN

1. **Set up the wallet.** Select the experimental network and a validating node you trust. Create a private wallet or restore its encrypted backup for that chain and pool. Save a copy and keep its password available. The public account that pays network fees needs its own funds and recovery material.
2. **Receive an invoice from the recipient.** The recipient creates a fresh one-time invoice and shares the entire `xmi1:` text or invoice file directly with the payer. An invoice identifies where to deliver private notes. Anyone who sees it can look for the matching receipt.
3. **Fund a private balance.** To move public XIAN into the pool, the payer first permits `con_native_shielded_pool` to take the exact amount and waits for the successful receipt. The deposit follows as a second transaction. Each has its own fee. A new permission replaces the previous one, and zero removes it.
4. **Review and pay.** Choose private XIAN, enter the amount and use the recipient’s one-time invoice. Check the destination, network, public fee payer and highest fee. Confirm once and wait for a successful receipt. The recipient can then sync their private wallet to see the finalized balance and spend eligible notes.
5. **Withdraw to a public account.** To move XIAN out of the pool, choose withdrawal and review the public destination and disclosed payout. The wallets use your own public account when you name no other. Change stays with the private wallet.

For wallet-specific controls and recovery steps, see the [wallet app](/tools/xian-wallet-app#private-xian), [browser wallet](/tools/xian-wallet-browser#private-xian) or [terminal wallet](/tools/xian-wallet-cli#private-xian).

The wallet reads the transaction fee limit from the selected validating node before preparing a payment and again before the fee payer signs. A budget equal to the limit is valid. If the policy cannot be verified or the budget exceeds the current limit, review the payment again once the node is available and the budget fits. This check reads public policy data. For a self-funded payment the wallet keeps the record on the device until submission.

The terminal wallet also supports [encrypted invoices and optional fee sponsorship](/tools/xian-wallet-cli#encrypt-an-invoice-and-ask-a-sponsor-to-pay-the-fee). A willing sponsor can pay the fee without your public account appearing as the payer. They can still link the handoff to your payment and relay the authorized record even after local expiry. Share the invoice only with the intended payer and use a separate key for the sponsor.

## Fees from the pool

On an explicitly enabled experimental network, the [terminal wallet](/tools/xian-wallet-cli#pay-the-fee-from-private-xian) can authorize a payment or withdrawal directly from private notes. Deposits and their allowances still come from a public account. Ordinary payments still use a public fee payer unless the owner explicitly chooses another mode.

The original private-fee payment (XPF1) combines the payment and a separate private fee debit in one signed frame. Observers see both candidate lists and can recognize the fee change output. They see the fee, operation and time. No public payer address is included. The payment amount and the recipient's identity remain concealed by the private payment mechanism. Withdrawals disclose the destination, net payout and fee. The node may also observe network metadata. These transactions have a distinctive format. Disjoint candidate lists do not guarantee anonymity against timing, deposit or ownership analysis.

The XPF1 format uses 194,995 bytes and 90,000 chi for a payment and 97,754 bytes and 45,000 chi for a withdrawal. The corresponding fees at 500 chi per XIAN are 180 and 90 XIAN. Only whole-atom prices are supported.

A separate experimental mode (XPF2) includes the fee in one payment proof. Two private notes must cover both the payment and the fee. One group of 50 candidate pairs supplies the 100 references. The wallet encrypts both outputs and randomizes their order. There is no separate fee change. It uses 97,253 bytes and 45,000 chi. At 500 chi per XIAN, paying someone 200 XIAN costs the sender 290 XIAN. Only the 90 XIAN fee is public.

**Can an observer see who paid?** With either private-fee mode, an observer sees that the fee came from private funds. The transaction contains no public payer address. An explorer may show a `private-fee/` identifier derived from a public spend serial. It does not identify a wallet. A public account paying for its own transaction or sponsoring a payment reveals its address. Pool activity, timing and network metadata can still help identify a user. Single-proof payments require independent security and privacy review. Use test funds only.

## What other people can see

A deposit publishes its two amounts. A withdrawal publishes its destination and payout. When a public account pays the fee its address is visible. The chain also publishes the operation, time, candidate inputs, output commitments and encrypted deliveries. Reusing a fee payer or transacting in a thin pool can link activity. Fifty candidate pairs in a proof do not guarantee fifty plausible people. An invoice or its delivery tag shared with an observer can identify the corresponding receipt.

A prepared private payment or withdrawal can be relayed by someone who possesses the complete record. The wallets keep those records local through review. In the terminal wallet, authorizing creation of this record and authorizing the public transaction fee are separate decisions. Keep ordinary proposals on the owner’s machine. For sponsorship, share only the encrypted request with the agreed sponsor and send its fresh key separately. Estimating a public deposit allowance shares the payer, pool and amount with the configured node.

In the wallet app and browser extension, **Activity** shows the transaction
hash and status without displaying the private payment record, signed envelope
or node response. A public allowance can still show the pool and amount.
This applies to both local submissions and indexed receipts. If a submission
is pending, use the private wallet’s recovery controls before sending again.
Activity is separate from the recovery data and does not change what the
chain publishes.

## Checking the ledger

After verifying the profile, the app and browser extension can issue a
one-time invoice locally. This does not confirm the pool is live. A profile
restored offline needs a network check before receiving. Configuration,
allowance review and pending transaction lookup need no note pages.

A first sync downloads the public history with [inclusion proofs](/api/#native-xian-private-pool-queries).
Later syncs can reuse verified public rows and request the missing ranges.
The app and extension cache rows in memory. The CLI keeps public pages and
proofs in the owner-only wallet database and verifies them again when read.
A node can observe the connection, ranges and checkpoint heights. The wallet
checks ownership, prior history and spent serials locally. Use a validating
node you trust for the committed headers. If proofs are unavailable, sync stops.

## What grows with the pool

Each proof references 100 distinct, previously enrolled notes arranged as 50 possible input pairs. Nodes fetch those notes from committed state. A larger pool gives the wallet more pairs to choose from. The payment still carries the same number of references and proof bytes.

Each proof spends two private notes. For an exact payment it can deliver both outputs to the recipient, who can then spend the received pair.

A wallet whose whole balance is one note cannot spend it yet. **Prepare for spending** in the wallets, or `private prepare-spending` in the terminal, makes an empty deposit that adds a second note. It costs only the network fee.

## Transaction size

| Operation | Binary record | Signed transaction on the five-validator Malachite localnet |
| --- | ---: | ---: |
| Deposit | 20,281 bytes | 23,914–23,915 bytes |
| Private payment | 97,241 bytes | 100,871 bytes |
| Withdrawal | 97,742 bytes | 101,377 bytes |

For ordinary public-fee transactions, sign the canonical payload with the
record as padded Base64 in `kwargs.record`. The SDK submits one binary
record in the following frame.

```text
58 49 41 4e 01 | 3,401-byte authorization | binary record | JSON header
```

The header is the canonical payload with `kwargs` set to `{"record":""}`.
The node restores the signed payload before checking both signatures.
This frame is for an existing account. An opening uses tag `58 49 41 4e 02`
and carries 3,968 bytes of public keys before the record.
Admission revision 8 requires the operation's binary encoding. Upgrade the
node, VM and SDK together on a fresh experimental network. Resolve pending
payments on their original network before upgrading.

The signed payload must fit 131,072 bytes after reconstruction. The chain ID,
nonce and budget can change the submitted size. The node uses the exact
submitted bytes for the transaction hash, [size minimum](/concepts/chi#transaction-minimums)
and [block capacity](/node/performance#block-chi-capacity).
[Binary broadcast](/api/#binary-broadcast) sends them directly.

Every validator checks the lattice proof, both per-note ML-DSA-65 authorizations and the two unspent serials. The canonical pool enforces unique note keys, accounts for deposits and withdrawals in units of 0.00000001 XIAN, and commits accepted outputs and deliveries. The ledger, spent-serial set, and a full wallet recovery scan grow over time. New spends require at least 100 distinct enrolled notes.

## Recovery

Use a unique, password-manager-generated password or a long random passphrase for the private wallet backup. Creating a wallet requires at least 12 characters. Existing backups open with their original password.

Keep an encrypted backup of the private wallet and its recovery information for the original chain and pool. Use a trusted, synchronized node when restoring. The wallet scans committed deliveries with its own keys, decrypts matching ML-KEM-768 envelopes, verifies the recovered coins, and checks which serials were spent. Restored notes can be spent once the wallet has the required input pair. Custody of a public fee-payer account alone does not recover a private wallet.

A balance scan shows committed notes and spends at the reported height. If a submission was interrupted, an outstanding signed transaction can still execute after a restore. Keep the original approval and transaction hash. Check that hash on the trusted validating node and reconcile its outcome before authorizing a replacement.

The protocol specification defines the exact wire encoding and authority checks. The MatRiCT+ paper describes the lattice assumptions and sampling variants. [Xian protocol](https://github.com/xian-technology/xian-contracting/blob/main/packages/xian-matrict/PROTOCOL.md) · [MatRiCT+ paper](https://eprint.iacr.org/2021/545)
