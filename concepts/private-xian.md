# Private XIAN payments

MatRiCT+ payments are an experimental, opt-in feature for isolated networks. Ordinary local and launch configurations leave the pool disabled. The experimental genesis binds the suite to one chain and one pool of native XIAN. Only test funds should enter this pool while the optimized prover’s anonymity for linked receipts and spends awaits independent review. The [independent review brief](https://github.com/xian-technology/xian-contracting/blob/0cb374556284c67b53940cba7fdfb9e3882d74dc/packages/xian-matrict/INDEPENDENT_REVIEW.md) identifies the exact software, security claims and reproducible checks.

## Send and receive private XIAN

1. **Set up the wallet.** Select the experimental network and a validating node you trust. Create a private wallet or restore its encrypted backup for that chain and pool. Save a copy and keep its password available. The public account that pays network fees needs its own funds and recovery material.
2. **Receive an invoice from the recipient.** The recipient creates a fresh one-time invoice and shares the entire `xmi1:` text or invoice file directly with the payer. An invoice identifies where to deliver private notes. Anyone who sees it can look for the matching receipt.
3. **Fund a private balance.** If the payer needs to move public XIAN into the pool, first approve the exact deposit allowance for `con_native_shielded_pool` and wait for its successful receipt. Then review and submit the deposit. Each operation has its own fee. A new allowance replaces the previous one, and zero revokes an unused allowance.
4. **Review and pay.** Choose private XIAN, enter the amount and use the recipient’s one-time invoice. Check the destination, network, public fee payer and chi budget. Confirm once and wait for a successful receipt. The recipient can then sync their private wallet to see the finalized balance and spend eligible notes.
5. **Withdraw to a public account.** To move XIAN out of the pool, choose withdrawal and review the public 64-character destination and disclosed payout. Change stays with the private wallet.

For wallet-specific controls and recovery steps, see the [mobile wallet](/tools/xian-wallet-mobile#private-xian), [browser wallet](/tools/xian-wallet-browser#private-xian) or [terminal wallet](/tools/xian-wallet-cli#private-xian).

The wallet reads the transaction fee limit from the selected validating node before preparing a payment and again before the fee payer signs. A budget equal to the limit is valid. If the policy cannot be verified or the budget exceeds the current limit, review the payment again once the node is available and the budget fits. This check reads public policy data. The private payment record stays on the device until submission.

## What other people can see

A deposit publishes its two amounts. A withdrawal publishes its destination and payout. The chain also publishes the fee payer, operation, time, candidate inputs, output commitments and encrypted deliveries. Reusing a fee payer or transacting in a thin pool can link activity. Fifty candidate pairs in a proof do not guarantee fifty plausible people. An invoice or its delivery tag shared with an observer can identify the corresponding receipt.

A prepared private payment or withdrawal can be relayed by someone who possesses the complete record. The wallets keep those records local through review. In the terminal wallet, authorizing creation of this record and authorizing the public transaction fee are separate decisions. Keep the resulting file on the owner’s machine. Estimating a public deposit allowance shares the payer, pool and amount with the configured node.

## What grows with the pool

Each spend references 100 distinct, previously enrolled notes arranged as 50 possible input pairs. Nodes fetch those notes from committed state. A larger pool gives the wallet more pairs to choose from. The payment still carries the same number of references and proof bytes.

The wallet spends two private notes. For an exact payment it can deliver both outputs to the recipient, who can then spend the received pair.

| Operation | Binary record | Signed transaction on the five-validator Malachite localnet |
| --- | ---: | ---: |
| Private payment | 97,241 bytes | 100,871 bytes |
| Withdrawal | 97,742 bytes | 133,959 bytes |

A strict private payment carries the 97,241-byte binary record once, between the account signature frame and the JSON header. The header has an empty `kwargs.record`. The node restores the padded Base64 string before checking the fee payer’s signature and executing the call. A text-only payment frame is invalid. Deposits and withdrawals carry their record in the JSON payload.

The 131,072-byte account limit applies to the complete message the fee payer signs, including the Base64 record. The chain ID and nonce can change the submitted size slightly. The block byte limit and transaction hash use the exact submitted bytes. [Binary broadcast](/api/#binary-broadcast) sends these bytes directly.

Every validator checks the lattice proof, both per-note ML-DSA-65 authorizations and the two unspent serials. The canonical pool enforces unique note keys, accounts for deposits and withdrawals in units of 0.00000001 XIAN, and commits accepted outputs and deliveries. The ledger, spent-serial set, and a full wallet recovery scan grow over time. New spends require at least 100 distinct enrolled notes.

## Recovery

Use a unique, password-manager-generated password or a long random passphrase for the private wallet backup. Creating a wallet requires at least 12 characters. Existing backups open with their original password.

Keep an encrypted backup of the private wallet and its recovery information for the original chain and pool. Use a trusted, synchronized node when restoring. The wallet scans committed deliveries with its own keys, decrypts matching ML-KEM-768 envelopes, verifies the recovered coins, and checks which serials were spent. Restored notes can be spent once the wallet has the required input pair. Custody of a public fee-payer account alone does not recover a private wallet.

A balance scan shows committed notes and spends at the reported height. If a submission was interrupted, an outstanding signed transaction can still execute after a restore. Keep the original approval and transaction hash. Check that hash on the trusted validating node and reconcile its outcome before authorizing a replacement.

The protocol specification defines the exact wire encoding and authority checks. The MatRiCT+ paper describes the lattice assumptions and sampling variants. [Xian protocol](https://github.com/xian-technology/xian-contracting/blob/main/packages/xian-matrict/PROTOCOL.md) · [MatRiCT+ paper](https://eprint.iacr.org/2021/545)
