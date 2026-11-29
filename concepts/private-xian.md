# Private XIAN payments

MatRiCT+ payments are an experimental, opt-in feature for isolated networks. Ordinary local and launch configurations leave the pool disabled. The experimental genesis binds the suite to one chain and one pool of native XIAN. Only test funds should enter this pool while the optimized prover’s anonymity for linked receipts and spends awaits independent review.

## Making a payment

The recipient creates a single-use invoice with their private wallet. Before a first deposit, the payer approves an exact public XIAN allowance for `con_native_shielded_pool` and waits for its receipt. The deposit draws from that allowance. A new approval replaces the prior allowance, and approving zero revokes it. The wallet can then spend two private notes using the invoice. A separate public account signs the outer transaction and pays the network fee. For an exact payment the wallet can send both outputs to the recipient so the recipient can immediately spend the pair. A withdrawal sends a disclosed amount to a public Xian address and returns private change.

A deposit publishes its two amounts. A withdrawal publishes its destination and payout. The chain also publishes the fee payer, operation, time, candidate inputs, output commitments and encrypted deliveries. Reusing a fee payer or transacting in a thin pool can link activity. Fifty candidate pairs in a proof do not guarantee fifty plausible people. An invoice or its delivery tag shared with an observer can identify the corresponding receipt.

## What grows with the pool

Each spend references 100 distinct, previously enrolled notes arranged as 50 possible input pairs. Nodes fetch those notes from committed state. A larger pool gives the wallet more pairs to choose from. The payment still carries the same number of references and proof bytes.

| Operation | Binary record | Complete signed transaction on the five-validator testnet |
| --- | ---: | ---: |
| Private payment | 97,241 bytes | 133,299 bytes |
| Withdrawal | 97,742 bytes | 133,972 bytes |

The 131,072-byte account limit applies to the payload that the fee payer signs. The base64 record and transaction fields count toward that limit. The signature is carried in the outer frame. Both operations fit the existing limits. The chain ID and nonce can change the complete size slightly.

Every validator checks the lattice proof, both per-note ML-DSA-65 authorizations and the two unspent serials. The canonical pool enforces unique note keys, accounts for deposits and withdrawals in units of 0.00000001 XIAN, and commits accepted outputs and deliveries. The ledger, spent-serial set, and a full wallet recovery scan grow over time. New spends require at least 100 distinct enrolled notes.

## Recovery

Keep an encrypted backup of the private wallet and its recovery information for the original chain and pool. Use a trusted, synchronized node when restoring. The wallet scans committed deliveries with its own keys, decrypts matching ML-KEM-768 envelopes, verifies the recovered coins, and checks which serials were spent. Restored notes can be spent once the wallet has the required input pair. Custody of a public fee-payer account alone does not recover a private wallet.

Legacy shielded balances and backups belong to a different protocol. Use their original network and pinned historical recovery tools. They cannot be submitted to this pool or used to claim its backing. See the [historical recovery instructions](https://github.com/xian-technology/xian-contracting/blob/main/docs/HISTORICAL_PRIVATE_NOTES.md).

The protocol specification defines the exact wire encoding and authority checks. The MatRiCT+ paper describes the lattice assumptions and sampling variants. [Xian protocol](https://github.com/xian-technology/xian-contracting/blob/main/packages/xian-matrict/PROTOCOL.md) · [MatRiCT+ paper](https://eprint.iacr.org/2021/545)
