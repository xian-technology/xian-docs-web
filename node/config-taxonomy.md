# Configuration Taxonomy

| Layer | Owns |
| --- | --- |
| Genesis | Chain ID, validator roster and signature suite, execution and account policies, and initial contracts and state |
| Prepared node home | Per-node identity, consensus and relay peers, RPC and metrics bind addresses, private application socket, and local stores |
| Application configuration | Query and simulation limits, logging, and optional BDS database and RPC settings |
| Deployment inventory | Approved genesis and image digests, signed-release identity, private interfaces, and selected host services |

Keep owner-controlled credentials and private keys outside version control.
A shared genesis or release recipe should be independently pinned and remain
identical across the network. The prepared home and private inventories
contain host-specific material.

- [Configuration](/node/configuration)
- [Node Roles and Profiles](/node/profiles)
- [Installation and Deployment](/node/installation)
