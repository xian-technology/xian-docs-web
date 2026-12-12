# Node Roles and Profiles

Choose a home and service configuration for the job each host performs.

| Role | Configuration |
| --- | --- |
| Validator | Networking identity and the approved local validator key or remote signer. Run on a private peer network. |
| Verifier-only replica | Networking identity and the agreed genesis. Follow the validator network and serve verified reads. |
| Archive | Verifier-only replica that retains certified blocks and receipts from the start of the chain. |
| Indexed replica | Replica with BDS enabled. Provide a trusted archival source for index rebuilds and recovery. |

For local development, set `--genesis-profile` during
[localnet initialization](/node/malachite-localnet). Select `standard` for
Ed25519 validators and Ed25519 accounts, `strict` for hybrid account
authorization with ML-DSA-65 validators, or `matrict` for an isolated
experimental private-pool chain.

Set runtime listeners, peers, and optional services in the prepared home
and approved deployment inventory. Keep execution and security policy in the
agreed genesis. See [Configuration](/node/configuration) and
[Runtime Features](/node/runtime-features).
