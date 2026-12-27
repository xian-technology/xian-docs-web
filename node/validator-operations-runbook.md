# Validator Operations Runbook

## Preflight

- Verify chain ID, genesis SHA-256, approved validator roster, and signed image
  digest through independent trusted channels.
- Check the [release approval](/node/upgrading#independently-approve-a-deployment)
  and expiry, including before a restart. Confirm the controller clock and
  persistent rollback database.
- Match peer IDs, TLS pins and the configuration digest to the
  [approved inventory](/node/configuration#remote-inventory). Check access
  to the private consensus and relay interfaces. Keep RPC loopback-bound.
- Check time synchronization, free disk space, durable signing state, and the
  network's recovery and communication procedures.
- Verify the archival replica serves the heights needed for replay,
  historical receipts, and validator recovery.

## Start and Maintain

[Deploy the initial validator group](/node/installation#deploy-on-linux) together.
Check `/ready` and compare the latest published block and application root
with trusted peers. Monitor [process and chain health](/node/managing), including
dropped peers, [signing activity](/node/managing#signing-alerts) and prolonged
loss of finality. Use `xian node health --expect-chain-id "$CHAIN_ID"` as a
local check. Compare progress with other operators before and after each
[peer change](/node/profiles#change-peer-bindings).
For maintenance, restart one validator at a time and verify it has caught up
before continuing. Keep the only live signer and its journal together.

On `XianClockDrift` (offset above one second for five minutes),
`XianClockDriftCritical` (above five seconds) or `XianClockUnsynchronised`,
check `chronyc tracking` and the [clock requirements](/node/malachite-localnet#synchronize-validator-host-clocks).
Peers refuse proposals timed more than five seconds ahead.

## Protocol Upgrades

Follow the [upgrade procedure](/node/upgrading#protocol-upgrades) when governance
schedules a new protocol.

1. Before voting yes, confirm that a release implementing the protocol and its
   exact components is published and approved. A yes vote commits you to
   running it before the activation height.
2. Install that release one host at a time, well before activation. Check that
   `/protocol_status` shows `upgrade_required: false` and that
   `next_upgrade.supported` is `true`. Then compare the block ID and
   application root with trusted peers.
3. `XianProtocolUpgradeUnsupported` and `XianProtocolUpgradeImminent` mean a
   host still lacks the release.
4. If a host exits repeatedly with status 86 and logs `protocol stop:`, it
   missed the upgrade. Install the release it names and restart it. The
   node catches up from its last committed height. Its store needs no other
   change.
5. After activation, confirm that all validators report the new protocol in
   `/status` `protocol_info`. Then archive a certified state snapshot taken at
   or above the activation height.

To withdraw an upgrade, approve `propose_protocol_cancel` before
`cancel_cutoff_blocks` remain. The node refuses a later cancellation, and the
upgrade activates as scheduled.

## Onboard or Exit

Use the approved validator account and consensus identity. Follow
[validator onboarding](/node/validators) and confirm the on-chain change before
making the operational change. Keep signer state and evidence through the
applicable unbonding window.

## Corrupted Consensus WAL

The consensus WAL (`consensus.wal` in the node data directory) holds the
votes this validator signed and the inputs of the height in progress. On
restart the node replays it, so it does not sign a conflicting vote.

A damaged header stops startup. The node exits and logs `Invalid WAL version`
or `Failed to read sequence number`. A missing or emptied WAL stops it with
`consensus WAL is missing or empty on an initialized node`. An entry with a
wrong checksum stops it once with `Malachite safety halt: Corrupted WAL entry
encountered`; the engine drops that entry and every later one, so the next
start runs. An entry cut off at the end is dropped without a stop. So are zeros after
the last entry, which a power loss can leave there. The node then logs
`dropped the unwritten end of the consensus WAL`. An entry
from another release stops every start with `failed to decode WAL entry`; run
the release that wrote it. The signing journal still refuses a conflicting
vote in all cases. Compare the node with its peers and keep the logs.

Do not delete, truncate, recreate or replace the WAL with an older copy.
A WAL without a vote the validator already signed can lead it to sign a
conflicting vote at the same height, which is a double sign. Stop the node
and copy its whole home, including stores, WAL, keys and signing journal,
as evidence. Then recover:

- With a remote signer, restore a
  [certified snapshot](/node/recovery-plans#install-a-certified-state-snapshot)
  into a fresh replica home and connect the same signer and its journal,
  following the [signer recovery procedure](/node/recovery-plans#malachite-validator-signing-and-recovery).
  The certified height must cover every height the validator signed.
- With a local signer, the node refuses a restored snapshot. Replace the
  signing identity through governance.

Xian offers no WAL reset, automatic or manual. Keep any recovery under
review by the network operators.

## Halt Recovery

Keep the existing stores, keys, journals, and logs intact. Compare the last
certified block, committed application root, and signer state with independent
operators. Diagnose clock drift, peer reachability, and version or policy
mismatches before restarting healthy stores.

For lost node state, use a verifier-only
[certified replay or snapshot](/node/recovery-plans#malachite-replica-bootstrap)
and follow the [signer recovery procedure](/node/recovery-plans#malachite-validator-signing-and-recovery)
before rejoining as a validator. Lost authoritative signing history requires
a governed key replacement. Keep any disputed recovery action under review by
the network operators.
