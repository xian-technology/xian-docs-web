# Configuration Taxonomy

| Layer | Owns |
| --- | --- |
| Genesis | Chain ID, validator roster and signature suite, execution and account policies, and initial contracts and state |
| Prepared node home | Networking and TLS keys, peer ID and pin bindings, signer configuration, RPC and metrics addresses, private application socket and local stores |
| Application configuration | Query and simulation limits, logging, and optional BDS database and RPC settings |
| Deployment inventory | Approved genesis, image, manifest and configuration digests, local TLS pin, release identity, trusted root, release sequence and expiry, private interfaces and host services |
| Deployment controller | [Release verification](/node/upgrading#establish-trust) tooling, trusted root file, metadata bundle and persistent rollback database |

Keep owner-controlled credentials and private keys outside version control.
A shared genesis or release recipe should be independently pinned and remain
identical across the network. The prepared home and private inventories
contain host-specific material.

- [Configuration](/node/configuration)
- [Node Roles and Profiles](/node/profiles)
- [Installation and Deployment](/node/installation)
