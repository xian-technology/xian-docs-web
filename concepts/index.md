# Core Concepts

Follow a transaction from signing to finality, then explore how validators
compute fees, execute contracts and agree on state.

## Transactions and consensus

- [Create an Account](/concepts/create-account), free and ready at once
- [Account Security](/concepts/account-security) for address custody, enrollment and recovery
- [Post-Quantum Security](/concepts/post-quantum-security) for network profiles, peer authentication and release trust
- [Transaction Lifecycle](/concepts/transaction-lifecycle) for the path from
  signed payload to finalized block
- [Consensus & Finality](/concepts/consensus) for Malachite consensus and
  validator agreement
- [The Application Boundary](/concepts/abci) for how the application and node communicate
- [State Model](/concepts/state-model) for how contract data is stored and
  committed
- [Chi & Metering](/concepts/chi) for execution pricing and limits
- [Deterministic Execution](/concepts/deterministic-execution) for the rules
  that keep every validator aligned

## Token and governance

- [The XIAN Token](/concepts/xian-token) for its uses, its supply and where fees go
- [Network Governance](/concepts/governance) for what validators decide and how

## Runtime-Specific Concepts

- [The Xian VM](/concepts/xian-vm) for the split between Python authoring and
  VM-native execution policy
- [Block Execution](/concepts/block-execution) for serial block execution in
  Rust
- [Time & Block Policy](/concepts/time-and-blocks) for `now`, idle blocks, and
  block-production policy

## Private payments

- [Private XIAN payments](/concepts/private-xian) covers deposits, spending, recovery, withdrawals and what is visible on-chain.

If you are new to Xian, read this section after the
[Architecture Overview](/introduction/architecture-overview) and before diving
into the lower-level API or node docs.
