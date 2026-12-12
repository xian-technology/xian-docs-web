# Validator Responsibilities

Validators sign consensus decisions and execute the same ordered transactions.
Before you [join the validator set](/node/validators), identify who can access
the signer, monitor the node and coordinate recovery with other operators.

## Protect the Signer

Keep one active signer per consensus key. Preserve its signing journal across
restarts and host changes. A snapshot of application state cannot establish
what the signer has already signed. If the journal is missing or disputed,
keep signing disabled and follow the
[signer recovery procedure](/node/recovery-plans#malachite-validator-signing-and-recovery).

## Keep Execution Consistent

Use the agreed genesis, node release and `xian-contracting` build. Validators
must agree on the `xian_vm_v2` runtime, gas schedule and compiler used for
contract submissions. Rehearse [upgrades](/node/upgrading) on a local network
and coordinate activation with the other validators.

## Monitor Participation

- [Synchronize the host clock](/node/malachite-localnet#synchronize-validator-host-clocks)
  and investigate drift, lost peers and missed signatures.
- Check readiness, disk space and progress at the [node](/node/managing).
  Compare block IDs and application roots with trusted peers at the same height.
- Monitor optional indexers separately. A lagging BDS feed can show stale
  history while the node continues to finalize blocks.

If finality stalls or roots diverge, preserve logs, stores and signing history.
Use the [operations runbook](/node/validator-operations-runbook) to coordinate
diagnosis and recovery.
