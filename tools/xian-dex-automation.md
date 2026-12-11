# xian-dex-automation

`xian-dex-automation` watches indexed DEX events, evaluates explicit YAML
rules, and optionally submits transactions from either a dedicated service
wallet or a constrained on-chain strategy vault.

Use it for deterministic rules. Use
[xian-intentkit](/tools/xian-intentkit) when a model should interpret a goal or
choose an action.

## Safety Model

- use a dedicated wallet funded only with the allowed trading budget
- keep `wallet.execute: false` while testing rules
- require an admin token for every non-health API route
- keep the service on loopback unless it is behind authenticated, protected
  infrastructure
- treat rule changes and wallet rotation as privileged operations
- prefer a strategy vault when the keeper should not have direct custody: the
  contract fixes the pair, direction, action, trade and cumulative spend caps,
  slippage, cooldown, deadline horizon, keeper, and withdrawal authority

Browser wallets are interactive and are not suitable as unattended service
signers.

## Minimal Configuration

```yaml
network:
  rpc_url: "http://127.0.0.1:26657"

dex:
  router_contract: "con_dex"
  pairs_contract: "con_pairs"

wallet:
  private_key_env: "XIAN_DEX_AUTOMATION_PRIVATE_KEY"
  execute: false

rules:
  - id: "demo-price-move"
    trigger:
      type: "price_move"
      pair_id: 1
      direction: "either"
      threshold_bps: 100
      cooldown_seconds: 300
    action:
      type: "swap_exact_in"
      src: "currency"
      amount_in: "1"
      max_slippage_bps: 100
```

Rule IDs must be unique within a configuration: each ID owns its persisted
baseline, cooldown and unresolved-outcome hold. Invalid API configuration
uploads leave the saved configuration unchanged.

The service persists event cursors and run records. Dry-run evaluations record
the planned action without broadcasting it.

Swap quotes round the input down to the source token's declared precision, as
the router does. An input that rounds to zero fails the quote. After a confirmed
swap, the worker refreshes the pair's reserves before evaluating another rule
for that pair.

Rejected transactions and receipts reporting failed execution are recorded as
failed runs, with the transaction hash retained when available. These failures
do not advance the rule's price baseline or start its action cooldown.

## Interruption and Concurrency Recovery

Before broadcasting a swap, the service saves its exact signed bytes, hash,
original RPC and chain, and intended baseline update in SQLite. Workers and API
evaluations sharing that database on one host serialize execution. A busy manual
evaluation returns `execution_busy`; event processing waits before advancing its
cursor. Only one transaction can remain unresolved across all rules.

Recovery runs on startup and at each polling interval, even without DEX events
or the original rule/signing key. It checks the saved hash and, when execution
is enabled, can rebroadcast only the same signed bytes, nonce, and deadline.
With `wallet.execute: false`, it checks receipts without broadcasting. It never
signs a replacement while the original transaction's outcome is unknown.

Inspect `GET /runs` for `pending` status, the transaction hash, and
`details.recovery_error`. Confirmed success updates the run, baseline, and
cooldown atomically; cooldown starts when success is reconciled. Confirmed
failure or a definitive first-attempt rejection does not advance rule state.
When the receipt is missing, recovery checks the saved signer's committed
nonce on the original chain. If it is consumed, the worker checks the same
receipt again in case the transaction committed during the nonce check.
If the receipt is still missing, the run becomes `outcome_unknown` with reason
`nonce_consumed_receipt_missing`. The signed transaction is retained without
rebroadcasting, and the shared queue is released. Independent rules can trade
from fresh state using the same wallet; only the affected rule returns
`rule_outcome_unknown`.

That hold survives restarts and configuration changes. Evaluations check for the
original receipt with a bounded lookup. When it becomes available, the existing
run records success or failure and the rule resumes with a fresh baseline and
cooldown. This also prevents replay when the recovered transaction reverted.
Until receipt recovery, that rule remains held; do not rename or recreate it to
bypass the hold. If nonce consumption cannot be verified, the shared queue stays
pending and recovery may rebroadcast only the original signed transaction.

This pause is local to the automation database and its dedicated signer. It does
not lock the DEX or other wallets. A confirmed rejection or reverted transaction
releases the queue for follow-up evaluations. The shared queue can remain paused
if neither a receipt nor nonce consumption can be verified; a timeout cannot turn
an unknown execution into a failed one.

Restore the original RPC and its transaction history when recovery is blocked.
Do not delete pending records or start with a fresh database to resume trading:
the original swap may already have executed. Expiry alone does not prove failure;
pruned receipts can require operator investigation.

Use one database path on a local filesystem on Linux or macOS, and a dedicated
signer. Different database copies, remote filesystems, and transactions submitted
outside this service do not share its coordination. Do not remove the adjacent
`.execution.lock` or `.configuration.lock` file while any process is running. Back up the database as one
consistent SQLite snapshot, including its pending execution journal.

The API rejects database path changes with HTTP 409. Stop all workers and API
processes before migrating the existing database. Event delivery can replay
after a crash; configure cooldowns for the strategy's intended behavior.

## Live Configuration Changes

API configuration and key changes automatically drain and restart workers. A
shared gate stops new evaluations while existing work finishes and pending
transactions are reconciled. The service publishes a new configuration revision
in SQLite; every worker sharing that database recreates its watcher, RPC client,
and signer, even without new events. Replacing a key at the same file path also
forces a reload, with execution disabled before replacement.

`GET /health` exposes `configuration_status`: `draining`, `restarting`, or
`active` for the embedded worker, and `worker_error` if startup/runtime fails.
Workers retry after failure. A configuration request waits while an outcome is
unknown; competing writes return HTTP 409. After a client timeout, check
`/config.yaml` and `/health` to determine whether the change completed.

If the original RPC is unavailable, submit a configuration using a healthy RPC
on the same chain. Drain recovery can query or rebroadcast the saved transaction
there, validating the original chain and hash, and falls back to the original
endpoint if needed. It never re-signs the unresolved transaction. Requests to
disable execution read receipts and committed nonce state only during drain. An explicit chain
change finishes the old transaction on its original chain before applying.

RPC, chain, or DEX-contract changes clear event cursors and price baselines.
Changing a rule's pair clears that rule's baseline. Cooldown timestamps are
preserved. Local file/environment edits require restarting affected processes;
API writes propagate through the shared database.

The five-node E2E suite includes a mandatory recovery phase using the canonical
DEX contracts: concurrent evaluations, process death after broadcast, live RPC
reload, a reverted swap followed by a successful swap, and an unrelated wallet
transacting while automation remains pending. All five validators must agree on
receipts and balances, with one nonce and one input debit per successful swap.
It also hides receipts for successful and reverted swaps while retaining real
committed-state reads: independent same-wallet trades must continue, original
decisions must not repeat across worker recreation or RPC reload, and restoring
receipts must safely release the affected rules.

## Strategy-Vault Custody

Each `con_dex_strategy_vault.py` deployment represents one owner-funded pair
and trade direction. The keeper can only call `execute_swap`; output remains
in the vault, only the owner can withdraw or unpause, and either owner or keeper
can emergency-pause. Limit changes can only tighten and automatically pause the
vault.

The service mirrors the intended on-chain envelope in its config and rejects
rules outside it:

```yaml
wallet:
  private_key_file: "state/strategy-vault-keeper.key"
  execute: false

custody:
  mode: "strategy_vault"
  strategy_vault:
    contract: "con_dex_strategy_vault_demo"
    keeper_address: "<64-character keeper public key>"
    pair_id: 1
    src: "currency"
    token_out: "con_dex_demo_token"
    max_trade_size: "1"
    total_spend_cap: "10"
    max_slippage_bps: 100
    cooldown_seconds: 300
    max_deadline_seconds: 300
```

Recipient overrides are forbidden in this mode. The local config is an
operator guardrail; the deployed contract is the final custody boundary. Its
price check uses the pool's execution-time quote, not an independent oracle.
A compromised keeper can trade against manipulated reserves within the spend
caps; the honest service additionally signs an off-chain quote/slippage bound.
See the [vault risk model](https://github.com/xian-technology/xian-dex-automation/blob/main/contracts/README.md#security-accepted-risk-of-the-in-transaction-price-check).

Keeper deadlines use the node's latest block timestamp and reserve five
seconds of headroom below the configured on-chain maximum. Short deadline
settings clamp that margin to retain at least one second after observed chain
time. This avoids treating a lagging block clock as if it were synchronized to
the service host while preserving the vault's strict on-chain cap.

The first contract version supports one pair, one direction, and plain
single-pair exact-input swaps. It does not support multi-hop or fee-on-transfer
routes, owner rotation, or cumulative-budget increases.

## Stack-Managed Setup

The target network must contain the DEX contracts, a usable pair and BDS-backed
`con_pairs.Sync` history for the event worker's persisted cursor. Manual
evaluation and transaction recovery use direct RPC reads.
For local testing:

```bash
cd ../xian-dex
uv run python scripts/bootstrap_dex.py --recipe local-demo

cd ../xian-stack
export XIAN_DEX_AUTOMATION_ADMIN_TOKEN="$(python3 -c 'import secrets; print(secrets.token_urlsafe(32))')"
python3 ./scripts/backend.py start --bds-enabled --dex-automation
python3 ./scripts/backend.py endpoints --bds-enabled --dex-automation
```

The stack-managed admin UI/API defaults to `http://127.0.0.1:38280`. When creating
service configuration, the stack creates a local key file under
`.artifacts/dex-automation/`; execution remains disabled until the operator
enables it. An existing configuration keeps its selected credential source.
The stack does not create an unused default key or inject a default key-file
environment override into that configuration. Explicit environment overrides
remain operator-controlled.

Stack status and setup results report the effective source in
`dex_automation_credential_source`: a file path or an environment-variable name,
never the private key. `dex_automation_wallet_key_path` contains the resolved
file path when a file supplies the key, and is `null` for an environment key.
If the configuration cannot be inspected, the source is unavailable and
`dex_automation_credential_source_error` reports that condition.

When creating service configuration, the stack rejects an existing empty keeper
key file. The strategy-vault bootstrap rejects empty files in both preview and
execute mode. Restore the intended key from backup before continuing. An empty
file is not treated as permission to generate a replacement identity.

### Operational Logs

Worker and HTTP diagnostics use UTC timestamps, severity, component and safe
rule/transaction context. Repeated worker failures report an initial failure,
periodic counts and a recovery transition instead of logging every retry.
Private keys, raw signed transactions and arbitrary upstream exception text
are excluded; exception types, stack locations and safe numeric status remain.

The stack exposes `dex_automation_log_path` in status. Its process capture has
seven-day application retention with size caps and idle cleanup; see
[Logs and Retention](/node/managing#logs). Transaction outcomes remain in the
service's durable run records, independently of log expiry.

### Local Strategy-Vault Exercise

After starting the localnet and installing the demo DEX pool, preview the
strategy-vault setup without writes:

```bash
cd ../xian-dex-automation
uv run --extra dev python scripts/bootstrap_strategy_vault.py
```

Deploy and fund the vault, create a local keeper key, unpause, write a service
config that remains in dry-run mode, and obtain a live quote:

```bash
uv run --extra dev python scripts/bootstrap_strategy_vault.py --execute
```

The standard localnet helper uses 100 currency only as a minimum keeper floor.
It estimates the exact prepared vault call, adds xian-py's fixed 2-chi margin
(`chi_to_supply`), reads `chi_cost.current_value()`, computes
`ceil(supplied_chi / chi_cost)`, and raises the funding target when required;
the swap supplies that chi. `--keeper-gas-funding` is a minimum override.
The estimate and submission reuse one call plan so quote/deadline kwargs cannot
drift between preflight and execution.

Add one actual keeper-triggered vault swap for an end-to-end local test:

```bash
uv run --extra dev python scripts/bootstrap_strategy_vault.py \
  --execute \
  --execute-swap
```

The helper reads only disposable localnet founder material from
`../xian-stack/.localnet/network.json`. Do not reuse those keys outside the
local network. A swap is reported as successful only after acceptance,
finalization, and a successful transaction receipt; a hash alone is not
treated as execution success.

## Admin API

`GET /` and `GET /health` are public to the local process. Rule, run, wallet,
configuration, custody, and manual-evaluation routes require
`Authorization: Bearer <XIAN_DEX_AUTOMATION_ADMIN_TOKEN>`.

The admin UI can manage the configured service key file, rules, configuration,
custody envelope, and manual pair evaluation. `GET /custody` returns the local
custody mode and strategy limits. The API does not return private key material.

## Related Pages

- [Xian DEX](/products/dex)
- [Local DEX Bootstrap](/node/local-dex-bootstrap)
- [xian-py](/tools/xian-py)
