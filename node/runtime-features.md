# Runtime Features

Set local application options in `config/xian.toml`. The agreed genesis and
committed policy govern transaction validity, fees, and deterministic execution.

## Execution Runtime

Validators compile submitted source to canonical IR and execute it through
`xian_vm_v2`. Genesis fixes the [execution policy](/node/upgrading#execution-policy).

## Chain Runtime Features

The [`matrict` profile](/node/malachite-localnet#choose-a-genesis-profile)
binds the private pool, its unique ID, its executable and the native
`currency` contract at genesis. Every validator verifies the same
[private payment rules](/concepts/private-xian).

## Logging

Important keys are:

- `app_log_level`
- `app_log_json`
- `app_log_rotation_hours`
- `app_log_retention_days`
- `app_log_max_file_mb`
- `app_log_max_total_mb`
- `transaction_trace_logging`

Keep transaction tracing off during normal operation. Use `DEBUG` for focused
diagnosis and reserve `TRACE` for short-lived deep inspection. Diagnostics use
bounded metadata; enabling tracing does not permit dumping private payloads.
Defaults retain application logs for up to seven days within a 250 MiB budget,
with 50 MiB segments. See [Logs and Retention](/node/managing#logs) for cleanup
timing, configuration and the separate Docker log limits.

## Readonly Simulation

Simulation runs contract calls without committing state. Configure it with:

- `simulation_enabled`
- `simulation_max_concurrency`
- `simulation_timeout_ms`
- `simulation_max_chi` (optional)

By default the node simulates with the chain's per-transaction cap
`max_tx_chi`. An operator `simulation_max_chi` can only lower that budget (the
node then uses `min(simulation_max_chi, max_tx_chi)`), and a governed
fee-policy change applies on commit. Profiles and `xian.toml` leave
`simulation_max_chi` unset unless an operator chooses a lower cap.

Simulation is useful for wallets and SDKs, but it is operator-funded compute.
Bound and rate-limit it on any exposed endpoint.

## Transaction Fee Mode

Genesis sets `__fee_policy` and `__chi_minimums`. Both fee modes
enforce the [minimums](/concepts/chi#transaction-minimums) and
[chain caps](/concepts/chi#chain-chi-caps). Only `paid_metered` debits
execution fees and distributes rewards. Validators can change these
settings through [governance](/node/protocol-governance#local-bundle).

## Block Execution

Validators apply [block transactions](/concepts/block-execution) in canonical
order. On Unix, each node can run one additional verifier for adjacent
private payments. See [parallel and serial verification](/node/performance#private-payment-verification).

## Metrics and Health

Set `metrics_addr` on a private interface in the native node configuration to
enable the separate OpenMetrics listener. App metrics cover runtime timing and
BDS indexed height, lag, database pool use, and storage alerts when enabled.

Use `/health` for RPC availability and `/ready` for a recent matching
checkpoint. See [Starting, Stopping and Monitoring](/node/managing).

## BDS

BDS is the optional Postgres-backed history index. Its settings cover:

- database connection and pool limits
- statement and acquisition timeouts
- contiguous-height catch-up and trusted RPC source
- periodic height checks and disk warning thresholds

These settings live only in the `[bds]` table of `xian.toml`; the password is
read from the file named by `[bds] password_file`. See
[Configuration](/node/configuration).

A commit wakes the indexer once for the whole block. BDS reads the local
committed height, fetches each missing block and its receipts from the
configured native committed-history feed, and writes one block at a time. A burst of blocks
can share one wake-up. The database records the last indexed height, so
the worker resumes after a restart or database outage. BDS startup and
database retries run in the background.

`catchup_poll_seconds` controls the periodic height check while idle.
Use a positive interval even when `catchup_enabled = false`. That setting
disables the idle timer, while retries still use the interval. Startup, commit
notifications, and retries continue to process every missing height.
Retain committed blocks and execution receipts for the longest expected outage, or
configure `rpc_url` to use a trusted archive of the same chain.

BDS does not change consensus. Its results can lag finalized state. Use direct
ABCI state queries for authoritative current values and BDS for history,
events, portfolios, candles and projections.

## Block Time

Contract `now` comes from finalized block time. Keep validator host clocks
synchronized. See [Time and Block Policy](/concepts/time-and-blocks).

## Related Pages

- [Configuration](/node/configuration)
- [Performance and Capacity](/node/performance)
- [Pruning and Retention](/node/pruning)
- [BDS Indexed Queries](/api/bds)
