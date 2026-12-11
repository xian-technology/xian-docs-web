# Validator Operations Runbook

## Preflight

- Verify chain ID, genesis SHA-256, approved validator roster, and signed image
  digest through independent trusted channels.
- Verify peer IDs and permissions for the private consensus and relay
  interfaces. Keep the validator RPC loopback-bound.
- Check time synchronization, free disk space, durable signing state, and the
  network's recovery and communication procedures.
- Verify the archival replica serves the heights needed for replay,
  historical receipts, and validator recovery.

## Start and Maintain

[Deploy the initial validator group](/node/installation#deploy-on-linux) together.
Check `/ready` and compare the latest published block and application root
with trusted peers. Monitor [process and chain health](/node/managing), including
dropped peers, signing participation, and prolonged loss of finality.
For maintenance, restart one validator at a time and verify it has caught up
before continuing. Keep the only live signer and its journal together.

## Onboard or Exit

Use the approved validator account and consensus identity. Follow
[validator onboarding](/node/validators) and confirm the on-chain change before
making the operational change. Keep signer state and evidence through the
applicable unbonding window.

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

For existing CometBFT deployments, use the
[runbook for that release](https://github.com/xian-technology/xian-docs-web/blob/58492295be26fe32dafbf8d5d50c4d5f583f9785/node/validator-operations-runbook.md).
