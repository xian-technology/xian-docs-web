# Glossary

Key terms used throughout the Xian documentation.

## A

### ABCI
Application Blockchain Interface. Clients use the node’s `abci_query` RPC method to read application data. The [Xian application](/concepts/abci) communicates with the consensus node over a private Unix socket.

## B

### BDS
The Blockchain Data Service indexes committed blocks, transactions, events and state changes in PostgreSQL. [Check index progress](/api/bds) before relying on a recent result.

### Block
A batch of transactions ordered and agreed upon by validators through consensus. Each block has a height (sequential number), a hash, a timestamp, and a list of transactions.

### Bundle
A hash-pinned set of artifacts used for deterministic packaging or recovery.
Examples include genesis contract bundles, product contract bundles, generated
operator handoff bundles, and governed state-patch bundles. See [Config Taxonomy](/node/config-taxonomy).

## C

### Caller
The immediate caller of a contract function, available as `ctx.caller`. When a user calls a contract directly, `ctx.caller` is the user's address. When contract A calls contract B, `ctx.caller` inside B is the name of contract A.

### Chi
The unit used to meter execution and reserve block capacity. The default
paid rate is 500 chi per XIAN. [Chi and metering](/concepts/chi) explains
the minimum charge, fee reservation and cost of unused chi.

### Construct
The `@construct` decorator marks a function that runs once when a contract is deployed. It initializes state and is never callable again after deployment.

### Contract
A Python source file deployed to the Xian blockchain. Contains state declarations, an optional constructor, and one or more exported functions. User-submitted contracts must have names of at most 64 characters starting with `con_`, and all deployed contract names must use lowercase ASCII letters, digits, and underscores only.

### Contract Bundle
A hash-pinned manifest for a deployable set of contract source files. Product
repos and contract repos can publish contract bundles; `xian-cli` can validate
them before deployment. See [Config Taxonomy](/node/config-taxonomy).

## D

### Delegation
XIAN that a holder adds to a validator's stake for a share of its fees. See [Staking Mechanics](/node/staking).

### Developer
The account that receives the developer share of a contract's fees. It is the deployer until it [passes the role on](/reference/submission-internals#changing-metadata).

### DAO
A group that holds funds together and decides by vote what happens with them. On
Xian each DAO is one contract whose account is the treasury. See [Xian DAO](/products/dao).

### Deploy Binding
A host-specific deployment value used by `xian-deploy`, such as a remote path,
published port, database credential, or memory limit.
See [Config Taxonomy](/node/config-taxonomy).

## E

### Example Contract
A small reference contract used by SDK examples or e2e tests. Example contract
sources live beside the example code that consumes them, usually in an SDK or
product repo.

### Export
The `@export` decorator marks a function as publicly callable -- by user transactions or by other contracts. All arguments must have type annotations.

## G

### Genesis
The first state of a chain: its chain ID, balances, validators, settings and
[system contracts](/reference/system-contracts). Every node starts from the same file.

### Governance
The [votes](/concepts/governance) by which validators change the network's settings.

## H

### Hash
A key-value mapping that persists on-chain. Supports up to 16 key dimensions. Declared with `Hash()` or `Hash(default_value=0)`.

### Hybrid account
An [account](/concepts/account-security) with separate active and recovery
roles. Each role requires both an Ed25519 signature and an ML-DSA-65
signature. Its address remains stable across key changes. A new one is
[free and ready at once](/concepts/create-account).

## I

### IR
Intermediate representation. Validators compile submitted source into [canonical IR](/concepts/xian-vm) for the native VM to execute.

## M

### Malachite

The Byzantine fault-tolerant consensus engine used by the native Xian node. It coordinates block proposals, validator votes, and certified decisions.

### Metering
The system that charges contract execution work. Xian uses the native
`xian_vm_v2` gas schedule to prevent infinite loops and ensure deterministic
chi accounting.

### ML-DSA and ML-KEM
ML-DSA verifies signatures on transactions, votes and peer handshakes.
ML-KEM helps establish a shared secret for [encrypted peer connections](/concepts/post-quantum-security).

## N

### Nonce
A per-sender number that prevents replay. The first nonce can be 0 through 1,023. Each later nonce must increase by 1 through 1,024 in block order. Committing a higher nonce invalidates lower pending ones, even if execution fails. See [Transaction Lifecycle](/concepts/transaction-lifecycle).

## O

### ORM
Object-Relational Mapping. In Xian, refers to the `Variable`, `Hash`, `ForeignVariable`, and `ForeignHash` classes that provide a Pythonic interface to on-chain storage.

## P

### Package
A code or build distribution unit, such as an SDK package, app package,
wallet package, or generated example artifact. See [Config Taxonomy](/node/config-taxonomy).

### Product
An optional application or protocol surface with one owning repo. Most products are
installed on a running chain. The nameservice, the DEX and the DAO contracts are
part of the genesis block, so nobody else can take their names. Products are not shipped
in node images. See [Products](/products/).

### Profile
A selection of settings for a node or network. A localnet genesis profile
chooses the account and validator policies. For a deployed node, its home
and inventory determine its [role and services](/node/profiles).

## R

### Receipt
The result of an included transaction. Check the execution status as well as the transaction hash. A failed transaction consumes its nonce and can incur a fee.

### RPC
The node’s remote procedure call interface. Use the [node RPC](/api/) to submit transactions, read committed state and inspect block history.

## S

### Signer
The original signer of a transaction, available as `ctx.signer`. This value never changes in a call chain -- even when contract A calls contract B, `ctx.signer` remains the address of the user who submitted the transaction.

### SLH-DSA
A hash-based signature scheme used for [release and checkpoint approvals](/node/upgrading#establish-trust).

## T

### Transaction
A signed request to execute a contract call or change account authority.
The [account policy](/concepts/account-security) determines which signatures are required.

### Treasury
XIAN and other tokens held by the system contract `dao`. Validators spend them by vote.

## U

### Unbonding
The wait before withdrawn stake can be claimed. See [Staking Mechanics](/node/staking#unbonding).

## V

### Validator
A node that participates in consensus. Validators propose blocks, vote on
block validity, and execute transactions. They must run the network's supported
runtime and satisfy its configured membership and bonding policy.

### Variable
A single-value storage primitive that persists on-chain. Declared with `Variable()` or `Variable(default_value=0)`. Use `.set(value)` and `.get()` to write and read.

## X

### x402
A way to pay for a web request. Xian supports [exact payments](/smart-contracts/standards/xsc-0002#x402-exact-payments) in XIAN and in tokens with permits.

### XIAN
The [native token](/concepts/xian-token) of the network, held in the contract `currency`.
It pays execution fees and is staked by validators.
