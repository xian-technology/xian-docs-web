# Account security

A Xian address is 64 lowercase hexadecimal characters. Contracts use this address for balances, allowances and `ctx.signer`. On a network with
the account registry, a registered address identifies a record containing the
current active and recovery public keys and a key epoch.
The address stays the same when those keys rotate. A wallet can
[check the network policy](/concepts/post-quantum-security#check-your-network)
and read `/get/_accounts.records:<address>` on a trusted node.

| Network policy | What a holder can do |
| --- | --- |
| No registry | Spend using the Ed25519 key for that address. |
| Migration policy (v1) | Enroll an existing address while enrollment is open. Its balance and address carry over. Unenrolled addresses still depend on Ed25519. |
| Strict policy (v2) | Use an account provisioned at genesis, or create a new address from the initial active and recovery public keys. The chain requires hybrid authorization for outgoing transactions. |
| Strict policy (v2) with `enrollment_open` | The same. In addition, an old Ed25519 address that genesis lists can register new keys once while the field is `true`. Its old key can do nothing else. |

At a fresh strict genesis, every account address with a nonzero XIAN
allocation must have a valid active and recovery key record in genesis, or be
listed as an old address that can upgrade. Never both.
This includes balances assigned through genesis rewards. Write each funded
key as exactly 64 lowercase hex characters. Genesis rejects uppercase and
whitespace-padded keys even if the canonical address has a record. Operators should
verify each record with its holder before approving the genesis hash.
Once the chain is running, a newly derived address can receive XIAN before
registration. Register both roles before spending.

On a strict network, only genesis can list an address. Read
`/get/_accounts.legacy:<address>` to check one. The upgrade stays open for one
year after launch. Then the validators close it with a
[state patch](/concepts/governance), and no patch can open it again. An address that has not upgraded by
then keeps its balance, but its holder can no longer move it. See
[Move your old XIAN](/concepts/move-old-xian).

On a v1 network, closing enrollment leaves the account policy at v1.
Verify the committed policy before choosing a signing method.

## Create, enroll and recover

Each role has an independent Ed25519 key and ML-DSA-65 key. An ordinary spend
requires both signatures from the current active role. The signed transcript
binds the role, public keys, key epoch and canonical transaction, including
the chain ID, nonce, call arguments and chi limit.

- **Create.** Generate fresh keys for both roles, export the master backup
  with a password of at least 12 characters, and reopen
  it to verify that it restores the same address and public record. On a paid
  chain, fund the derived address so it can pay for its registration. The
  holder proves possession of both new roles. Receiving a transfer alone
  does not register a spending key.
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

An encrypted master backup can recreate both roles. Store it offline and
keep its password separately. If you lose both the recovery credential and
access to the master, an active credential can spend the remaining funds but
cannot replace the account keys. A spend
service only needs the active credential. Restore into a wallet for the
correct chain and compare its record and epoch with a trusted committed state.
An RPC acknowledgement confirms submission; wait for a successful committed
receipt and check the resulting record before relying on a transition.

## What the account protects

A registered account rejects an Ed25519-only signature even when it uses the right
address, nonce and call. Contracts that authorize through a separate signer,
external bridge, or custom proof have their own trust assumptions. [Native currency permits](/smart-contracts/standards/xsc-0002)
require both current active keys on migration and strict networks. The experimental [private XIAN pool](/concepts/private-xian) requires a separate genesis selection.

The [Solana bridge](/products/bridge) can issue one-time hybrid
deposit addresses on a strict network after an operator provisions them
offline. The worker receives an encrypted spending credential and a signed
account creation transaction. The operator keeps recovery material offline.
Telegram declines to issue Ed25519 deposit addresses on a strict network.
Assets and custody on an external chain depend on that chain's signing rules.

Validator votes use separately provisioned consensus keys. Peer connections,
RPC credentials and the operator's software distribution channel have their own
security requirements. See [Consensus and finality](/concepts/consensus) and
[release approval](/node/upgrading#independently-approve-a-deployment).
