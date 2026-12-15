# Upgrading

Agree on the target release and maintenance procedure with network operators
before changing a validator. Validate on a disposable localnet and rehearse
recovery with the same release and genesis.

## Execution Policy

Genesis commits `__execution_policy` with execution revision
`xvm-execution-20`, gas schedule `xvm-gas-8`, bytecode `xvm-2`, set codec
`xian-set-1`, compiler admission `xian-admission-9`, transaction admission
`xian-fastpath-admission-4` and account authorization
`xian-account-authorization-2`. The node enforces the account authorization
revision and checks the native runtime against its corresponding fields.
Missing or mismatched policy in genesis or persisted state fails before contract
bootstrap or state replacement. Contracts and governed state patches cannot
change this protected record. Every field must match the selected runtime.
Startup checks the compiler revision in both the standalone compiler and the
compiler linked into the VM.

Use the native `xian-tech-vm-core` build required by the ABCI package in the
accepted release. At startup the node verifies the native interfaces it needs
for transaction admission and finalized receipts. A missing required
interface stops startup. Install the matching VM package and restart the
application if that check fails.

The VM charges canonical module IR reads before parsing or traversing
imports, using the transaction's shared budget. The first load of each module
pays the same charge on cold and warm nodes. Preparation includes dynamic
imports and deployment constructors. See [Module preparation](/reference/chi-costs#accounting).

The runtime uses structured VM exception types and arguments for failure
categories, never parsed message text. Only exported functions are external
entrypoints; constructors run through deployment. State roots commit exact
stored value bytes (`xian-state-root-v3`). These rules, numeric semantics and
metering all affect replay compatibility.

Application snapshots use format 2 and carry the execution policy. Import
checks the policy before replacing application state. Bootstrap a node through
replay or a verified full node-store snapshot. The exported state includes
the protected policy in its application-root commitment.

## Consensus Backend Compatibility

Use the schema-two Stack `release-manifest.json` for the
`xian-node-malachite` image. It pins the native node source and dependencies.
Keep the Rust node and Xian application from the same release.

Start each network from its agreed genesis. Confirm that every host uses the
same genesis digest and execution policy before the first vote.

## Independently Approve a Deployment

Obtain the release manifest SHA-256, image digest, and genesis SHA-256
through an independently trusted channel. Pin the Stack release workflow's
exact signing certificate identity and issuer in the inventory. Verify the
signed manifest, image, and prepared home's public identity before startup.

Native deployment uses [The Update Framework](https://theupdateframework.github.io/specification/latest/)
with an Xian SLH-DSA-SHA2-192s adapter. Provision the verifier, initial root
and its SHA-256 independently. Keep the controller database across releases.
Root and targets each have a separate three-of-five quorum. Targets delegates
release and checkpoint paths to independent three-of-five quorums. The release
approval covers the exact manifest, image digest, sequence and Unix expiry.
Separate snapshot and timestamp signatures bind the metadata and its freshness.

Keep each release key in its own private, mode-0600 PKCS#8 PEM file.
Use the regular file directly. On signing systems and the deployment
controller, update the hash-pinned requirements and install the trusted
`verify_slh.py` alongside `release_keys.py`. Keep OpenSSL installed. Each
counted signature must pass both OpenSSL and a separate CPython verifier
using built-in SHA-2. The node image needs no additional packages.
The signer rejects symlinks and checks each
signature before export. Review the manifest digest, byte length, immutable
image reference, sequence and expiry independently before signing. The
approval and the delegated metadata must expire at the same time.

Rotate a root one version at a time with signatures from both old and new
root quorums. Rotate a delegated key through its parent, then refresh child,
snapshot and timestamp metadata. An expired or inconsistent chain blocks
deploy, upgrade and restart. Renew approvals before expiry. Migrating from
flat signatures requires TUF approval of the release and the same persistent
sequence database.

Coordinate the initial peer transport
upgrade across the quorum because the new profile rejects legacy peers.
See the [deployment role](https://github.com/xian-technology/xian-deploy/tree/main/roles/xian_malachite).

## Choose the Procedure

| Change | Procedure |
| --- | --- |
| Compatible image or operational update | Rehearse on localnet and use the agreed one-host-at-a-time maintenance order. Check readiness and the committed checkpoint between hosts. |
| Compiler, execution, metering, state format, or consensus-rule change | Coordinate an activation boundary and a recovery plan with the network's operators. Validate exact replay compatibility. |

Run the [native release checks](/node/localnet-e2e#release-safety), verify
artifacts on the deployment architectures, and keep an independently checked
archival replica. Rehearse both certified replay and state snapshot restore.
Preserve existing validator stores and signing history during a compatible
update. Treat reversal after a consensus or execution change as coordinated
recovery. [Recovery Plans](/node/recovery-plans)

After each host is ready, verify the expected image and chain ID, compare its
block ID and application root with trusted peers, and confirm validator
participation and BDS catch-up where enabled.
