# Upgrading

Agree on the target release and maintenance procedure with network operators
before changing a validator. Validate on a disposable localnet and rehearse
recovery with the same release and genesis.

## Execution Policy

Genesis binds each chain to one `__execution_policy`. These are the values
for a fresh chain built from the current source.

| Field | Required value |
| --- | --- |
| `execution_revision` | `xvm-execution-22` |
| `gas_schedule` | `xvm-gas-8` |
| `bytecode_version` | `xvm-2` |
| `set_codec` | `xian-set-1` |
| `compiler_admission_revision` | `xian-admission-10` |
| `tx_admission_revision` | `xian-fastpath-admission-6` |
| `account_authorization_revision` | `xian-account-authorization-3` |

Read the committed policy with [`/get/__execution_policy`](/api/#current-state-queries).
The node also requires the VM's exact host API revision (`xvm-host-api-1`,
reported by `runtime_info`) at startup and refuses to start on any other.
The node checks genesis, stored state, account authorization, the native VM
and both the standalone and embedded compilers. A missing field, incompatible
revision or missing native interface stops startup. Use the matching node,
VM and genesis for replay and recovery. Keep existing data intact and use a
separate home for a fresh chain.

Contracts and governance patches cannot change the execution policy.
Validators can adjust [fee limits and minimums](/node/protocol-governance#local-bundle).
Use compatible SDKs for [binary private payments](/concepts/private-xian)
and [account permits](/smart-contracts/standards/xsc-0002). Execution
revision 22 verifies permits against the registered active account keys,
so sign them with an SDK release that supports account permits.

The VM charges canonical module IR reads before parsing or traversing
imports, using the transaction's shared budget. The first load of each module
pays the same charge on cold and warm nodes. Preparation includes dynamic
imports and deployment constructors. See [Module preparation](/reference/chi-costs#accounting).

The runtime uses structured VM exception types and arguments for failure
categories, never parsed message text. Only exported functions are external
entrypoints; constructors run through deployment. State roots commit exact
stored value bytes (`xian-state-root-v4`, see [State root format](/concepts/state-model#state-root-format)). These rules, numeric semantics and
metering all affect replay compatibility.

Application snapshots use format 2 and carry the execution policy. Import
checks the policy before replacing application state. For node bootstrap use
[certified replay or a certified state snapshot](/node/recovery-plans#malachite-replica-bootstrap). The exported state includes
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

The native deployment controller checks the image with Cosign and requires
a separate approval through [The Update Framework (TUF)](https://theupdateframework.github.io/specification/latest/).
Xian uses a custom `xian-slh-dsa` adapter for SLH-DSA-SHA2-192s. A stock TUF
client needs this adapter to verify the metadata. These checks cover the
native node deployment. Wallet downloads and SDK packages have their own
release processes.

### Establish trust

Obtain the verifier, initial root and its exact SHA-256 independently of
the release being checked. Retain the original pin across rotations.
Keep a protected, persistent SQLite database per release channel and a
trusted controller clock. Configure the [inventory](/node/configuration#remote-inventory)
with the approved digests, sequence and Unix expiry.

| Role | Authority | Required signatures |
| --- | --- | --- |
| `root` | Authorize the top-level keys and thresholds | 3 of 5 |
| `targets` | Delegate separate release and checkpoint paths | 3 of 5 |
| `releases` | Bind the exact manifest, image digest, sequence and expiry | 3 of 5 |
| `checkpoints` | Bind a [checkpoint descriptor](/node/recovery-plans#authenticate-a-checkpoint) | 3 of 5 |
| `snapshot` | Bind the versions, lengths and digests of signed targets metadata | 1 by default |
| `timestamp` | Bind the metadata snapshot and limit its lifetime | 1 by default |

Use separate keys for every role and separate custodians within a quorum.
A TUF snapshot describes repository metadata. A node state snapshot
contains blockchain data and requires its own [restore checks](/node/recovery-plans#install-a-certified-state-snapshot).

### Verify a release

On the signing systems and controller, install OpenSSL 3.5 or later with
SLH-DSA-SHA2-192s support. Use a reviewed `xian-deploy` checkout with
`verify_slh.py` alongside `release_keys.py`. Install the pinned requirements
in the signing and Ansible Python environments from that checkout.

```bash
python3 -m pip install --require-hashes -r requirements-tuf.txt
```

OpenSSL signs and verifies. For every signature counted toward a threshold,
a separate CPython process also verifies the same canonical bytes using
built-in SHA-256 and SHA-512 with the OpenSSL bindings disabled. If either
check is unavailable or rejects the signature, it cannot count. Both checks
share the host and metadata parser. The node image needs no extra verifier.

Keep each unencrypted PKCS#8 PEM on encrypted storage in its own regular
mode-0600 file. The signer rejects symlinks and checks its output before
export. Review the manifest digest and length, immutable image reference,
sequence and expiry independently before signing. Assembly alone does not
verify the approvals. Use the signing procedure in
`roles/xian_malachite/README.md` from the same trusted checkout. To verify
the staged bundle, pass the values approved for the channel. This writes
to the state database. Use a protected copy for prepublication testing.

```bash
python3 roles/xian_malachite/files/release_auth.py verify \
  --root "$ROOT" --root-sha256 "$ROOT_SHA256" \
  --repository "$REPOSITORY" --state "$STATE" --manifest "$MANIFEST" \
  --manifest-sha256 "$MANIFEST_SHA256" --image "$IMAGE" \
  --sequence "$SEQUENCE" --expires "$EXPIRES"
```

### Rotate keys and prevent rollback

- **Root change.** Advance one version at a time. Both the preceding and
  replacement root quorums must sign the same candidate. Retain intermediate
  versions. If a root quorum is compromised, reestablish trust independently.
- **Delegated key change.** Update the parent delegation and sign a higher
  child version with the replacement quorum. To revoke a delegation, remove
  it from the parent. Refresh snapshot and timestamp metadata.
- **Renewal or rollback.** Renew before expiry. An identical retry can reuse
  its sequence. Changed release content, a changed approval expiry or an
  intentional return to a previous image requires a higher sequence and
  fresh approval.
- **Verification failure.** Deploy, upgrade and restart stop on a stale or
  inconsistent chain. Authenticated revocations persist even when later
  checks fail. Preserve the database. If lost, independently confirm the
  latest trusted versions and release sequence before recovery. Direct
  Docker commands bypass these checks.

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
