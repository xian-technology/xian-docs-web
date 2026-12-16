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

At a fresh strict genesis, every account address with a nonzero XIAN
allocation must have a valid active and recovery key record in genesis.
This includes balances assigned through genesis rewards. Write each funded
key as exactly 64 lowercase hex characters. Genesis rejects uppercase and
whitespace-padded keys even if the canonical address has a record. Operators should
verify each record with its holder before approving the genesis hash.
After launch, holders can receive XIAN at a newly derived address before
registering its keys.

Closing v1 enrollment does not activate v2. Moving an existing network to
strict authorization requires a coordinated upgrade. Operators must account
for every unregistered balance, confirm active and recovery keys with
holders, and review contracts that accept separate signatures.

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
- **Rotate or recover.** Use the current recovery credential or its offline
  master to approve replacement of both roles. Each incoming role must prove
  possession. The active credential can spend until the replacement commits.
  After commit, transactions signed at the prior epoch fail. Verify the
  replacement backup before discarding any earlier one.

::: warning Recovery requires an unused nonce
Spending, rotation and recovery share one [nonce sequence](/concepts/transaction-lifecycle).
Never sign a transaction at the maximum nonce (9,007,199,254,740,991).
If that transaction commits, even if execution fails, the account cannot
spend, rotate or recover. A stolen active credential can exhaust the nonce
sequence even when the owner has a separate recovery credential.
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
external bridge, or custom proof have their own trust assumptions. Native
Ed25519-only permits cannot substitute for hybrid spending authority in the
strict execution profile. The experimental [private XIAN pool](/concepts/private-xian) requires a separate genesis selection.

The [Solana bridge](/tools/#solana-bridge) can issue one-time hybrid
deposit addresses on a strict network after an operator provisions them
offline. The worker receives an encrypted spending credential and a signed
account creation transaction. The operator keeps recovery material offline.
Telegram declines to issue Ed25519 deposit addresses on a strict network.
Assets and custody on an external chain depend on that chain's signing rules.

Validator votes use separately provisioned consensus keys. Peer connections,
RPC credentials and the operator's software distribution channel have their own
security requirements. See [Consensus and finality](/concepts/consensus) and
[release approval](/node/upgrading#independently-approve-a-deployment).
