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
against trusted peers before proceeding.

## What to Monitor

At minimum, alert on:

- latest height and block age
- `catching_up` and peer count
- Malachite and Xian application process availability
- validator signing and missed-block behavior
- disk space and retained history
- application errors and transaction rejection rate
- BDS indexed height, lag, pool use, and alerts when enabled

An RPC endpoint that answers can still be unhealthy if height or block age is
stale. Compare against trusted peers.

## Logs

Use localnet `logs --home <home> --node <index>` to read native development
process logs. For a container, inspect the node's Compose service logs and the
rotating application logs under the prepared application home. Application log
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
duplicate storage during compression. Existing managed timestamped ZIP archives
are included in cleanup; unrelated files are left alone.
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
container log limits. PostgreSQL and the Rust node retain their native record formats. Recreate existing
containers to apply changed driver options. Do not delete or truncate files
inside Docker's log storage directly.

The detached DEX worker has bounded process-capture logs available through its backend status path. The limits use `XIAN_SERVICE_LOG_MAX_FILE_MB`, `XIAN_SERVICE_LOG_MAX_TOTAL_MB`
and `XIAN_SERVICE_LOG_RETENTION_DAYS` with the same 50/250 MiB and seven-day
defaults. Capture rotates hourly and checks expiry every five minutes, including
quiet periods. Restart these services to change their capture limits.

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
release. Verify schema 10, genesis, execution policy and native block
history. In the stack BDS overlay, set `XIAN_PUBLIC_QUERY_ENABLED=1` even
when your TLS proxy connects over loopback. The private development CLI
has no readiness gate. Never forward public traffic to that CLI.

Use the gated listener for both `/graphql` and `/readyz`. Keep the node RPC
private and use a direct read-only connection to the same PostgreSQL
database as BDS. The proxy confirms the reader session with the node,
compares synced RPC, committed and indexed heights, and checks the block
hash. Pin the accepted genesis digest with `XIAN_POSTGRAPHILE_GENESIS_SHA256`
for a specific launch. Disable HTTP caching and stale responses.

Probe failures, alerts and lag close access with HTTP 503. Fresh checks
reopen it automatically. Simulate an RPC interruption and a database
outage before enabling public routing. Continue monitoring consensus
progress separately. Local agreement cannot prove the wider network is live.

Alert on validator participation, peer count, stalled blocks, disk pressure,
and BDS lag. Check the [clock requirements](/node/malachite-localnet#synchronize-validator-host-clocks)
when peers reject proposals or finality slows.

## Recovery and Maintenance

Use [Recovery Plans](/node/recovery-plans) for certified recovery and
[Pruning and Retention](/node/pruning) for historical storage maintenance.
