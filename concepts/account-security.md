# Account security

Every wallet makes a new account for free: [Create an account](/concepts/create-account).
This page explains the keys behind it.

A Xian address is 64 lowercase hexadecimal characters. Contracts use this address for balances, allowances and `ctx.signer`. A network with
strict accounts keeps a record for each address that has sent a transaction. It contains the
current active and recovery public keys and a key epoch.
The address stays the same when those keys rotate. A wallet can
[check the network policy](/concepts/post-quantum-security#check-your-network)
and read `/get/_accounts.records:<address>` on a trusted node.

| Network policy | What a holder can do |
| --- | --- |
| No registry | Spend using the Ed25519 key for that address. |
| Migration policy (v1) | Enroll an existing address while enrollment is open. Its balance and address carry over. Unenrolled addresses still depend on Ed25519. |
| Strict policy (v2) | Create an address from its keys, free and offline. The [first transaction](#the-first-transaction) carries the public keys. The chain requires hybrid authorization for outgoing transactions. |
| Strict policy (v2) with `enrollment_open` | The same. In addition, an old Ed25519 address that genesis lists can register new keys once while the field is `true`. Its old key can do nothing else. |

At a fresh strict genesis, every account address with a nonzero XIAN
allocation must have a valid active and recovery key record in genesis, or be
listed as an old address that can upgrade. Never both.
This includes balances assigned through genesis rewards. Write each funded
key as exactly 64 lowercase hex characters. Genesis rejects uppercase and
whitespace-padded keys even if the canonical address has a record. Operators should
verify each record with its holder before approving the genesis hash.
After the start, everybody creates accounts without asking the network.

On a strict network, only genesis can list an address. Read
`/get/_accounts.legacy:<address>` to check one. The upgrade stays open for one
year after launch. Then the validators close it with a
[state patch](/concepts/governance), and no patch can open it again. An address that has not upgraded by
then keeps its balance, but its holder can no longer move it. See
[Move your old XIAN](/concepts/move-old-xian).

On a v1 network, closing enrollment leaves the account policy at v1.
Verify the committed policy before choosing a signing method.

## The first transaction

On a strict network nobody registers. The address of a new account is a hash of its four public
keys, two for each role. A wallet calculates it offline, and it can receive at once.

The network sees the keys when the account sends for the first time. This transaction is an
ordinary call that also carries the public keys:

- **It costs the same.** The keys add nothing to the minimum chi or the metered bytes. They
  count only for the size limits of transactions, blocks and the pool.
- **Nobody can exchange the keys.** They must give the sender's address, and both active keys
  sign the transaction in a form that is valid only together with them.
- **The network stores the keys with the transaction**, also if its call fails. It stores nothing
  if the account can't pay the fee.
- **Several can wait at once.** Until the first one is in a block, each transaction carries the
  keys. From the next block on, the short form without them works.
- **Before it, a contract knows no keys** of the account. So a
  [permit](/smart-contracts/standards/xsc-0002) or a payment signature can't be checked yet.
  Send something first.

Wallets and SDKs choose the form themselves. The account can send the first transaction
with any call, for example a transfer.

## Create, enroll and recover

Each role has an independent Ed25519 key and ML-DSA-65 key. An ordinary spend
requires both signatures from the current active role. The signed transcript
binds the role, public keys, key epoch and canonical transaction, including
the chain ID, nonce, call arguments and chi limit.

- **Create.** A wallet derives the keys of both roles from the twelve words, or a program
  makes fresh ones and exports their master backup. The words or the backup
  bring the account back as long as its keys were never replaced. The network does
  not check the recovery keys at the first transaction, so a program should
  reopen its backup and compare the address before it accepts funds.
- **Enroll.** On a v1 network, authorize migration with the current Ed25519 key
  while it is trusted. Supply possession proofs for the new roles. Confirm
  the committed record before treating the address as protected. Closing
  enrollment leaves the unenrolled accounts under Ed25519.
- **Upgrade an old address.** On a strict network with `enrollment_open: true`,
  a listed address enrolls the same way. The old key signs this one transaction,
  which binds the new keys, the address, the nonce and the chain ID, so it
  can't be replayed on another chain. The address pays `transition_chi` from its
  own balance. From the next block on, only the new keys count.
- **Rotate or recover.** Use the current recovery credential or its offline
  master to approve replacement of both roles. Each incoming role must prove
  possession. The active credential can spend until the replacement commits.
  After commit, transactions signed at the prior epoch fail. Verify the
  replacement backup before discarding any earlier one.

::: warning Recovery requires an unused nonce
Spending, rotation and recovery share one [nonce sequence](/concepts/transaction-lifecycle).
Each transaction can advance the nonce by at most 1,024. A spend that
commits first can still invalidate a pending recovery. In that case, fetch
the next nonce and sign the recovery again. If the maximum nonce
(9,007,199,254,740,991) ever commits, even a failed call leaves no nonce
for spending, rotation or recovery.
:::

The twelve words hold both roles of a new account. So all three wallets can
[replace its keys](/concepts/create-account#if-somebody-saw-your-words) the first time without an
older backup file, once the account has sent something. After a rotation, the words alone no
longer open the account. Keep the new backup file: it holds the recovery credential for the next one.

An encrypted master backup can recreate both roles. Store it offline and
keep its password separately. If you lose both the recovery credential and
access to the master, an active credential can spend the remaining funds but
cannot replace the account keys. A spend
service only needs the active credential. Restore into a wallet for the
correct chain and compare its record and epoch with a trusted committed state.
An RPC acknowledgement confirms submission; wait for a successful committed
receipt and check the resulting record before relying on a transition.

## What the account protects

A strict account rejects an Ed25519-only signature even when it uses the right
address, nonce and call. Contracts that authorize through a separate signer,
external bridge, or custom proof have their own trust assumptions. [Native currency permits](/smart-contracts/standards/xsc-0002)
require both current active keys on migration and strict networks. The experimental [private XIAN pool](/concepts/private-xian) requires a separate genesis selection.

On a strict network, the [Solana bridge](/products/bridge) gives every deposit a new account, and
the Telegram bot gives one to every user. Like all new accounts, they need no registration.
Assets and custody on an external chain depend on that chain's signing rules.

Validator votes use separately provisioned consensus keys. Peer connections,
RPC credentials and the operator's software distribution channel have their own
security requirements. See [Consensus and finality](/concepts/consensus) and
[release approval](/node/upgrading#independently-approve-a-deployment).
