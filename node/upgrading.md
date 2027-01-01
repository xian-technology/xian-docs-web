# Upgrading

Agree on the target release and maintenance procedure with network operators
before changing a validator. Validate on a localnet and rehearse
recovery with the same release and genesis.

## Execution Policy

Genesis writes the chain's execution schedule to `__execution_policy`. Each
entry names a protocol and the height it applies from. A protocol fixes the
execution rules and these components. A new chain runs protocol 1 from height 1.
Current releases implement protocol `1` only.

| Field | Required value |
| --- | --- |
| `execution_revision` | `xvm-execution-23` |
| `gas_schedule` | `xvm-gas-8` |
| `bytecode_version` | `xvm-2` |
| `set_codec` | `xian-set-1` |
| `compiler_admission_revision` | `xian-admission-11` |
| `tx_admission_revision` | `xian-fastpath-admission-8` |
| `account_authorization_revision` | `xian-account-authorization-4` |
| `state_root` | `xian-state-root-v4` |

Genesis also fixes two limits for later entries. These limits never change.

| Limit | Public networks | Local and e2e networks |
| --- | --- | --- |
| `min_lead_blocks` | 10,000 | 20 |
| `cancel_cutoff_blocks` | 1,000 | 5 |

An upgrade activates at least `min_lead_blocks` after the block that approves
it. A cancellation must be approved at least `cancel_cutoff_blocks` before the
activation height.

Read the committed schedule with [`/get/__execution_policy`](/api/#current-state-queries)
or the `/execution_schedule` query. `/protocol_status` reports the protocol of
the next height, the next upgrade, whether this build supports both, and the
protocols this build implements.
The node also requires the VM's exact host API revision (`xvm-host-api-3`,
reported by `runtime_info`) at startup and refuses to start on any other.
The node checks genesis, stored state, account authorization, the native VM
and both the standalone and embedded compilers. A missing field, incompatible
revision or missing native interface stops startup. Use the matching node,
VM and genesis for replay and recovery. Keep existing data intact and use a
separate home for a fresh chain.

Contracts and state patches cannot change the schedule. Only an approved
[protocol upgrade](#protocol-upgrades) adds an entry, and only an approved
cancellation removes one.
Validators can adjust [fee limits and minimums](/node/protocol-governance#local-bundle).
Transaction admission revision 8 changes the wire bytes, transaction IDs
and size charges of strict native deposits and withdrawals. Keep older
chains on their matching builds. A fresh experimental chain needs the
matching genesis schedule, VM, node and wallets.
Use compatible SDKs for [binary private payments](/concepts/private-xian)
and [account permits](/smart-contracts/standards/xsc-0002). The VM verifies
permits against the active account keys that the network stores.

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

## Protocol Upgrades

A protocol upgrade changes execution rules at an agreed height without a new
genesis. A release can implement several protocols and runs each block under
the protocol the schedule names for its height.

1. A release that implements the new protocol is published and approved.
2. A validator proposes it with `propose_protocol_upgrade(protocol, components,
   activation_height, summary, uri, emergency)`. The activation height must be
   at least the governance upgrade delay after the proposal. The public delay
   is 1,209,600 blocks, or 86,400 blocks in an emergency. Validators vote. On
   approval the node schedules the entry and sets the proposal's status to
   `scheduled`. The node refuses entries that break the schedule rules. It sets
   the status to `refused` and logs `protocol proposal {id} refused:` with the
   reason.
3. Install the release at any time before the activation height, one host at
   a time. It continues on the current protocol until that height, so the
   validators do not need to stop at the same time.
4. A node whose release lacks the scheduled protocol reports
   `upgrade_required` in `/protocol_status` and its `/status` `protocol_info`.
   It logs an error every 1,000 blocks. The
   [protocol alerts](/node/managing#protocol-upgrade-alerts) fire.
5. At the activation height every upgraded node switches. A node that was not
   upgraded stops after committing the block before that height. It logs
   `protocol stop:` with the required protocol and exits with status `86`.
   On restart it refuses again with the same line, before it opens its socket.
   The container supervisor keeps restarting it. Repeated exits with status 86
   mean the host needs the new release. Install it and the node catches up.
6. After the activation height, export a certified state snapshot at or above
   it and archive it with the release.

Cancel an upcoming upgrade with `propose_protocol_cancel(protocol, summary,
emergency)`. The cancellation's status becomes `applied` and the upgrade's
becomes `cancelled`. An upgrade can be cancelled until `cancel_cutoff_blocks`
before its activation height. After that, the node refuses the cancellation.

If more than a third of the voting power runs a release without the new
protocol, the chain halts at the activation height. It resumes when those
validators install a supporting release. No node runs a block under the
wrong protocol, so the chain cannot fork.

A release replays every height from its replay floor. Startup refuses state
whose next height runs a protocol below that floor. The refusal names the
snapshot to restore or the release to use. The localnet `full` and
`upgrade` suites rehearse the whole procedure; see [Localnet E2E](/node/localnet-e2e#upgrade-suite).

## Applied State Patches

A node reads every file in `config/state-patches` when it starts. A new release
can have stricter rules for contract code. What that means for a file depends on
the state of the node:

| State patch | What the new release does |
| --- | --- |
| Applied, with the same file | Recognizes it by its hash. It is neither checked nor compiled again. This also holds after a snapshot restore. |
| Applied, but the file is missing | Starts. Rebuilding the BDS index across that height needs the file. |
| Applied, but the file was changed | Checks it like a new file. Restore the original. |
| Approved, rejected or unknown | Checks it. If the release refuses the file, the node does not start and names the reason. Remove a rejected file. For an approved one keep the old release and [withdraw the patch](/node/protocol-governance#withdraw-an-approved-patch). |

An empty node that replays from height 1 has not applied any patch yet. If the
new release refuses an old file, start this node from a
[certified snapshot](/node/recovery-plans#install-a-certified-state-snapshot)
above the patch, or replay with the release that applied it.

An index rebuild uses the code that was written when the patch was applied, so
it gives the same result with a newer release.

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
  container or systemd commands bypass these checks.

## Choose the Procedure

| Change | Procedure |
| --- | --- |
| Compatible image or operational update | Rehearse on localnet and use the agreed one-host-at-a-time maintenance order. Check readiness and the committed checkpoint between hosts. |
| Compiler, execution, metering, state format, or consensus-rule change | Ship it as a new protocol and schedule it through a [protocol upgrade](#protocol-upgrades). Validate exact replay compatibility and agree on a recovery plan with the network's operators. |

Run the [native release checks](/node/localnet-e2e#release-safety), verify
artifacts on the deployment architectures, and keep an independently checked
archival replica. Rehearse both certified replay and state snapshot restore.
Preserve existing validator stores and signing history during a compatible
update. Treat reversal after a consensus or execution change as coordinated
recovery. [Recovery Plans](/node/recovery-plans)

After each host is ready, verify the expected image and chain ID, compare its
block ID and application root with trusted peers, and confirm validator
participation and BDS catch-up where enabled.

Before you stop a host, confirm that the validators left without it sign and
hold strictly more than two thirds of voting power. With five equal validators,
one host can be away. If another one fails meanwhile, the chain stands. `/status`
still says `catching_up: false` then, so watch `latest_block_time`; the
`XianBlockProductionStalled` alert fires only after about seven minutes. Start
the stopped host again, with either release. The chain continues at the same
height.

If the new release does not start, or does not follow its peers, go back to the
previous image on this host before you touch the next one. A compatible update
keeps the stores, so the old release continues with them. Approve the previous
image under a [higher sequence](#rotate-keys-and-prevent-rollback).
