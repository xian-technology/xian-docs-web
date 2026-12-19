# Runtime Features

Set local application options in `config/xian.toml`. The agreed genesis and
committed policy govern transaction validity, fees, and deterministic execution.

## Execution Runtime

`xian_vm_v2` is the only supported execution runtime. Validators derive
canonical IR from submitted source and execute it through the native VM. There
is no supported operator switch to a second engine or gas schedule.

## Chain Runtime Features

Ordinary genesis files leave the native XIAN payment pool disabled. The experimental network binds its single pool, unique ID, executable and native `currency` contract at genesis. It requires strict hybrid account authorization, ML-DSA validator keys and paid metering. Every validator executes the same verifier. [Private XIAN payments](/concepts/private-xian)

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

| Mode | Behavior |
| --- | --- |
| `paid_metered` | reserves the supplied budget; charges execution plus half of unused chi (rounded down); rewards use execution chi only |
| `free_metered` | execution remains metered, but no native-token execution fee or fee-derived reward is created |

Both modes carry the same hard chi caps: `max_tx_chi` (default 200,000) bounds
one transaction's `chi_supplied` and `max_block_chi` (default 1,500,000) bounds
the block's total. `free_metered` does not make execution unlimited.

The genesis commits the mode and caps in the protected consensus state value
`__fee_policy`. Both modes enforce [transaction minimums](/concepts/chi#transaction-minimums)
stored in `__chi_minimums`. Changes require an approved network policy transition. See
[Chain Chi Caps](/concepts/chi#chain-chi-caps) for the rules and enforcement.

## Block Execution

Blocks always execute serially, in canonical order, in the Rust block
executor. See
[Block Execution](/concepts/block-execution).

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
Setting `catchup_enabled = false` disables that timer. Startup, commit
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
