# Starting, Stopping and Monitoring

Use [Localnet](/node/malachite-localnet#read-logs-and-stop) for native development
processes and `xian-deploy` for prepared homes on Linux.

## Lifecycle Commands

Run these commands individually from `xian-deploy`. Set `INVENTORY` to
the approved inventory path and replace `validator-1` with the target host.
Use `stop.yml` only when you intend to leave that host offline.

```bash
ansible-playbook -i "$INVENTORY" playbooks/status.yml
ansible-playbook -i "$INVENTORY" playbooks/health.yml
ansible-playbook -i "$INVENTORY" playbooks/restart.yml --limit validator-1
ansible-playbook -i "$INVENTORY" playbooks/stop.yml --limit validator-1
```

Check `/health` for RPC responsiveness and `/ready` for agreement between
the Rust and application checkpoints at a recent height. Verify the chain ID
and head with `/status`. Restart one validator at a time and confirm readiness
against trusted peers before proceeding. During deployment, Ansible checks
that `/ready` and the BDS index, when enabled, have reached at least the
height from the preceding `/status` response. A malformed height, unclear
sync status, RPC error or inconsistent BDS lag stops a rolling operation.
When changing peers, wait for a committed block beyond both pre-restart
height readings and a new precommit from each active validator being
restarted. Check the affected host before resuming a stopped rollout.

After a start, a node waits up to three seconds for enough of its configured
`peers` to connect before it joins consensus. If peers stay unreachable, it
starts without them. Compare the peer list with `/net_info` in that case.

## What to Monitor

At minimum, alert on:

- latest height and block age
- `catching_up` and peer count
- Malachite and Xian application process availability
- validator signing activity, signer connectivity and sync transitions
- disk space and retained history
- host clock offset and synchronization
- scheduled protocol upgrades this release does not implement
- application errors and transaction rejection rate
- BDS indexed height, lag, pool use, and alerts when enabled

An RPC endpoint that answers can still be unhealthy if height or block age is
stale. Compare against trusted peers.

## Live Checks

Use the private RPC of one node. The CLI defaults to loopback port 26657.

```bash
xian node status --expect-chain-id "$CHAIN_ID"
xian node peers --node-url http://127.0.0.1:26657
xian node health --expect-chain-id "$CHAIN_ID"
# On an indexer, also require a healthy, verified index at its observed tip.
xian node health --expect-chain-id "$CHAIN_ID" --require-bds
```

`status` emits JSON even during an outage. Use `health` in automation for
a nonzero exit on failure. Inspect `issues`, `ready`, `peer_count` and `bds`.
`node_info.version` is the release of the consensus node and
`application_version` that of the application. If they differ, only one of the two
was updated.
The probes run sequentially. A busy indexer can briefly lag by a block.
Check whether the gap closes. A valid peer report with zero connections
can pass on an isolated node. Verify the expected peers separately.

For `--require-bds`, verify that the alert list is empty and
`index_height_delta` is zero. A negative delta means the index is ahead
of the node even when `height_lag` is zero.

Scrape the private application exporter as `xian_abci`.
`xian_current_block_height` tracks the durable commit marker, including
between blocks. It starts at zero on an empty store. The shared rules
raise `XianNodeInfoMissing` if a reachable target omits this gauge or
`xian_node_info` for two minutes. The alert for a stopped chain,
`XianBlockProductionStalled`, reads Malachite's own height and does not need this
exporter.

If the application does not answer the node for ten seconds, the node logs
`the application has not answered yet`. It keeps waiting, so look at the
application.

### Signing alerts

Read `result.signing` on `/status`. Check `mode` (local, remote or replica),
`session_up` and `expected`. After startup or activation, use the later of
`expected_since_height` and `last_precommit_height` as the baseline. The
CLI flags an active validator without a session or more than ten heights
behind that baseline. Compare `last_prevote_height` and `failures_total`
with logs. The observations reset on process restart.

Scrape the private native `/metrics` endpoint as `xian_malachite` with
consistent target labels for all nine `xian_validator_` series. The
shared stack dashboard and rules cover these conditions.

| Signal | Trigger |
| --- | --- |
| Missing precommits | More than ten heights behind for a minute while the local head advances |
| Unavailable signer | A minute without a signer session during active duty |
| Signing errors | An observed failure increase over five minutes during active duty |
| Incomplete scrape | A live target lacks a signing metric for two minutes |
| Persistent sync | Fifteen minutes in catch-up |
| Repeated sync changes | At least six transitions in fifteen minutes with head movement and an active validator during that window |

Compare the head with independent peers. Check clock synchronization,
connectivity, signer logs and the signing journal. Preserve the journal
during diagnosis. A local signature cannot establish delivery. See
[validator liveness](/node/validators#liveness-and-activation-limits).

### BDS recovery

On the Grafana **Xian BDS Recovery** dashboard, check the minimum retained
history margin alongside height lag. The margin is the next block BDS needs
minus the earliest block retained by its node. A negative margin means at
least one reporting indexer needs history that its node has pruned. Zero
means the next required block is the earliest one available. If the margin
is absent, check the BDS database and block source before assuming recovery
is possible.

## Measure Storage Growth

Include contracts that return large values and emit events in capacity
tests. A metered block can generate more than 96 MiB of finalized results.
Measure peak memory, consensus storage, checkpoint size and indexing time
with the intended application and consensus builds. Input block size alone
cannot predict these costs.

```bash
xian node storage --home "$NODE_HOME" > first.json
# After a representative traffic interval, sample the same paths.
xian node storage --home "$NODE_HOME" --previous first.json
```

The report separates consensus data, application LMDB and the BDS spool.
If BDS reports malformed block metadata in a spool file, check the file
before resuming recovery. Compaction leaves it in place.
Supply `--postgres-dir` for local PostgreSQL or `--spool-dir` for a custom
spool on both runs. Logical bytes show store growth. `seconds_to_full`
uses the loss of free space across the entire device, including other
workloads. A null estimate means there is no comparable decline to project.
Allow space for [retention backlogs](/node/pruning) and restore drills.

## Logs

Use localnet `logs --home <home> --node <index>` to read native development
process logs. For Docker, inspect the Compose service logs. For rootless
Podman, read the systemd user journal on the host.

```bash
sudo journalctl _UID="$(id -u xian-node)" _SYSTEMD_USER_UNIT=xian-node.service
```

If a Podman validator keeps restarting before the container appears, look for
clock errors here. Run `sudo -u xian-node chronyc -n tracking` on the host and
check `chronyc sources -v`. Once Chrony synchronizes and the estimated clock
error is at most 250 ms, the next startup check can pass.

For the integrated image also inspect the rotating application logs under
the prepared application home. Application log
settings live in `config/xian.toml`.

Start at `INFO`, use `DEBUG` for focused diagnosis, and use `TRACE` only
briefly. Keep `transaction_trace_logging` disabled during normal operation.

Useful stages include `check_tx`, `prepare_proposal`, `process_proposal`,
`finalize_*`, and `simulate_tx`.

Xian-owned records have a UTC timestamp with milliseconds, severity, component,
message and named context. For a failed transaction, search its hash, then
compare its block height, stage and outcome across nodes. Node `tx_hash` is the
canonical execution hash recorded as `hash` inside the finalized execution
receipt. The RPC/submission hash identifies the submitted bytes and is
a different digest; it appears as `raw_tx_hash` in stages that receive raw bytes.
Hex letter case can differ, but changing case does not convert one digest to the
other. Keep both identifiers when collecting an incident. Off-chain services use
request, rule or incident identifiers where available. Unexpected errors retain
exception types and stack locations; private keys, request bodies, arguments,
SQL parameters and local variables are excluded. Expected rejections include
safe reason codes. Multiline and oversized values are escaped or shortened.

Keep the incident's relevant log excerpts, effective configuration without
credentials, software revisions, affected transaction hashes, and heights from
each node. A later matching height does not establish which state an earlier
read observed. Metrics and receipts complement logs; logging is not a durable
transaction ledger.

### Retention and Disk Limits

| Setting | Default | Meaning |
| --- | --- | --- |
| `app_log_rotation_hours` | `1` | Rotate an active segment by elapsed time |
| `app_log_retention_days` | `7` | Remove expired managed application files |
| `app_log_max_file_mb` | `50` | Maximum segment size in MiB |
| `app_log_max_total_mb` | `250` | Combined active/archive budget in MiB |

Size limits can remove older entries before seven days. The archive budget
reserves room for a full active segment, so deletion can occur before actual
usage reaches the total. Cleanup runs at startup, rotation and hourly while the
node is running, including idle periods. Expired files on a stopped node are
removed when it starts again. Archives are uncompressed to avoid temporary
duplicate storage during compression. Unrelated files are left alone.
Age is measured from each segment's last write. A record can therefore outlive
the configured interval by the segment's time span and the cleanup interval;
these are both bounded while the service is running.

File write failures emit a safe UTC diagnostic to stderr at most once per minute;
cleanup failures emit one per cleanup cycle. These include the operation, error
type and numeric OS error code without paths or exception payloads. A failed
record is dropped and later writes/cleanup retry. Failure of stderr itself does
not stop the node. Alert on these diagnostics and disk usage: retention cannot
recover space when the filesystem denies access.

Set size limits in the application configuration. Both must be positive integers, and the total must be
at least the segment limit. Restart the application after changing logging
configuration.

Check the selected deployment's Docker logging driver for its separate
container log limits. PostgreSQL and the Rust node retain their native record formats. Recreate
a container to apply changed driver options. Do not delete or truncate files
inside Docker's log storage directly.

Budgets apply per log root or container, not to the whole host. Include every
enabled container and application log root in disk sizing. Chain data, BDS data,
backups, exported incident evidence and E2E artifacts have separate retention.

## Monitoring Surfaces

| Surface | Use |
| --- | --- |
| Node RPC | canonical node, block, transaction, and consensus reads |
| direct ABCI query | canonical Xian state and runtime queries |
| Xian and Malachite metrics | alerts and time-series monitoring |
| dashboard REST/WebSocket | operator and explorer UI |
| BDS queries | indexed history and event feeds |
| GraphQL | optional generated query layer over BDS |

Dashboard, GraphQL, and BDS are outside consensus. BDS can lag the finalized
head while it catches up.

### Public GraphQL

Initialize a new chain with a fresh BDS database using the selected node
release. Verify schema 11, genesis, execution policy and native block
history. Configure the PostGraphile proxy with `POSTGRAPHILE_RPC_URL` for
the node's private RPC and `POSTGRAPHILE_CONNECTION` for the BDS reader.
Expose only the proxy port through your TLS gateway.

Use the gated listener for both `/graphql` and `/readyz`. Keep the node RPC
private and use a direct read-only connection to the same PostgreSQL
database as BDS. The proxy confirms the reader session with the node,
compares synced RPC, committed and indexed heights, and checks both
the block ID and application hash at the indexed tip. Require a zero
signed height difference and no active BDS alerts before routing traffic.
An index ahead of the node also fails this check. Pin the network's genesis digest with `POSTGRAPHILE_GENESIS_SHA256`. Disable HTTP caching and stale responses.

Probe failures, alerts and lag close access with HTTP 503. Fresh checks
reopen it automatically. Simulate an RPC interruption and a database
outage before enabling public routing. Continue monitoring consensus
progress separately. Local agreement cannot prove the wider network is live.

Alert on validator participation, peer count, stalled blocks, disk pressure,
and BDS lag. The shared rules read the node exporter's kernel clock state:
`XianClockDrift` warns at an offset above one second for five minutes,
`XianClockDriftCritical` fires above five seconds for one minute, and
`XianClockUnsynchronised` warns after fifteen unsynchronised minutes.
Check the [clock requirements](/node/malachite-localnet#synchronize-validator-host-clocks)
on these alerts and when peers reject proposals or finality slows.

Use the **Xian Shared Network** dashboard to compare clock offset and
synchronization by instance. After two minutes of failed scrapes,
`XianNodeExporterDown` warns that disk and clock monitoring are unavailable.
If the exporter responds but either clock series is missing for two minutes,
`XianClockMetricsMissing` warns you to check the timex collector. On Docker
Desktop the exporter reads the Linux VM clock. Run it on the validator
host to monitor that host's clock.

`XianBdsAlertsPresent` tracks five minutes of active BDS alerts separately
for each target. Inspect the affected instance in **Xian BDS Recovery**.

### Protocol upgrade alerts

The native node exports `xian_protocol` (the protocol of the next height),
`xian_protocol_upgrade_height` (zero when no upgrade is scheduled) and
`xian_protocol_upgrade_supported` (zero when this release lacks the scheduled
protocol). `/status` carries the same values in `protocol_info`.

| Alert | Severity | Trigger |
| --- | --- | --- |
| `XianProtocolUpgradeUnsupported` | warning | An upgrade this release lacks has been scheduled for five minutes |
| `XianProtocolUpgradeImminent` | critical | That upgrade activates in fewer than 10,000 blocks |

Alertmanager suppresses the warning while the critical alert fires. Install a
release that implements the scheduled protocol before the activation height.
Otherwise the node stops after the height before it. It exits with status 86
and logs `protocol stop:`. The supervisor restarts it into the same refusal
until you install that release. See [Protocol Upgrades](/node/upgrading#protocol-upgrades).

### Waiting treasury payouts

A payout from the treasury [waits seven days](/concepts/governance#payouts-from-the-treasury)
after its approval, and its voters can cancel it in that time. The `xian-monitoring.tar`
asset of the stack contains a script that raises an alert for each waiting payout. Run it
every ten minutes, for example with cron:

```cron
*/10 * * * * python3 /opt/xian/monitoring/alertmanager/payout_alert.py --rpc-url http://127.0.0.1:26657 --alertmanager-url http://127.0.0.1:9093
```

The alert `XianTreasuryPayoutWaiting` names amount, token, recipient, and date. Without
`--alertmanager-url` the script prints the waiting payouts, and cron mails them.

## Recovery and Maintenance

Use [Recovery Plans](/node/recovery-plans) for certified recovery and
[Pruning and Retention](/node/pruning) for historical storage maintenance.
