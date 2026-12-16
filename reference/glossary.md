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
Xian's name for transaction execution energy and the unit of computation cost
on the network. In the default paid fee mode, users pay for chi with XIAN at the on-chain `chi_cost.S:value` rate, initially 20 chi
per XIAN in the canonical bundles. In `free_metered` mode, chi
meter execution without charging a native-token execution fee.

### Construct
The `@construct` decorator marks a function that runs once when a contract is deployed. It initializes state and is never callable again after deployment.

### Contract
A Python source file deployed to the Xian blockchain. Contains state declarations, an optional constructor, and one or more exported functions. User-submitted contracts must have names of at most 64 characters starting with `con_`, and all deployed contract names must use lowercase ASCII letters, digits, and underscores only.

### Contract Bundle
A hash-pinned manifest for a deployable set of contract source files. Product
repos and contract repos can publish contract bundles; `xian-cli` can validate
them before deployment. See [Config Taxonomy](/node/config-taxonomy).

## D

### Deploy Binding
A host-specific deployment value used by `xian-deploy`, such as a remote path,
published port, database credential, or memory limit.
Deploy bindings do not define node runtime posture; the node profile does.
See [Config Taxonomy](/node/config-taxonomy).

## E

### Example Contract
A small reference contract used by SDK examples or e2e tests. Example contract
sources live beside the example code that consumes them, usually in an SDK or
product repo.

### Export
The `@export` decorator marks a function as publicly callable -- by user transactions or by other contracts. All arguments must have type annotations.

## H

### Hash
A key-value mapping that persists on-chain. Supports up to 16 key dimensions. Declared with `Hash()` or `Hash(default_value=0)`.

### Hybrid account
An [account](/concepts/account-security) with separate active and recovery
roles. Each role requires both an Ed25519 signature and an ML-DSA-65
signature. Its address remains stable across key changes.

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
A per-sender number that prevents replay. A transaction must exceed the sender’s last committed nonce. Gaps are allowed. Committing a higher nonce invalidates lower pending ones, even if execution fails. See [Transaction Lifecycle](/concepts/transaction-lifecycle).

## O

### ORM
Object-Relational Mapping. In Xian, refers to the `Variable`, `Hash`, `ForeignVariable`, and `ForeignHash` classes that provide a Pythonic interface to on-chain storage.

## P

### Package
A code or build distribution unit, such as an SDK package, app package,
wallet package, or generated example artifact. Packages may use contract bundles,
bundles, profiles, and templates, but they are not the same thing as those
runtime and protocol artifacts. See [Config Taxonomy](/node/config-taxonomy).

### Product
An optional application or protocol surface with one owning repo. Products are
installed after a chain exists; they are not genesis contracts and are not
shipped in node images. See [Products](/products/).

### Profile
A node-local JSON contract that tells `xian-cli`, `xian-stack`, and
`xian-deploy` what one node should run. Profiles are usually generated from a
network manifest and a template. See [Node Profiles](/node/profiles).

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

### Template
A reusable starter shape for creating or joining networks and generating node
profiles. Templates live in `xian-configs/templates/`; they are defaults, not
live network state. See [Config Taxonomy](/node/config-taxonomy).

### Transaction
A signed request to execute a contract call or change account authority.
The [account policy](/concepts/account-security) determines which signatures are required.

## V

### Validator
A node that participates in consensus. Validators propose blocks, vote on
block validity, and execute transactions. They must run the network's supported
runtime and satisfy its configured membership and bonding policy.

### Variable
A single-value storage primitive that persists on-chain. Declared with `Variable()` or `Variable(default_value=0)`. Use `.set(value)` and `.get()` to write and read.

## X

### XIAN
The native currency of the Xian network. Used for transfers between addresses,
staking, and execution fees on paid-fee networks.
