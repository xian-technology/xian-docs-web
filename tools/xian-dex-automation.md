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
- replacing the wallet keeps the previous key in an archive file beside the
  active one; move remaining funds and delete that file yourself
- `recipient` must be a 64-character lowercase hex address or a `con_` contract
- `max_slippage_bps` limits the move between quote and execution; it does not
  protect against somebody who moves the pool price to trigger a rule. Set
  [`min_price`](#minimum-price) for that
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
      min_price: "0.9"
      max_slippage_bps: 100
```

### Minimum price

`min_price` is the fewest output tokens per source token that a rule accepts,
after the pool fee and price impact. Below it the rule skips with
`below_min_price` and stays armed. The limit is also part of the signed minimum
output, so the swap reverts if the price falls before it runs. The worker
multiplies the configured input by `min_price` exactly and rounds the product
up to 30 decimal places. A minimum that exceeds every possible quote leaves
the rule armed.

The field is optional but recommended. The trigger, the quote and
`max_slippage_bps` all use the pool's current price, so they cannot stop
somebody who moves that price to trigger the rule and trade against it. The
larger `amount_in` is compared with the pool, the more this pays. Choose a price
that you would accept in any market.

Rule IDs must be unique within a configuration: each ID owns its persisted
baseline, cooldown and unresolved-outcome hold. Invalid API configuration
uploads leave the saved configuration unchanged.

The service persists event cursors and run records. Dry-run evaluations record
the planned action without broadcasting it.

Swap quotes round the input down to the source token's declared precision, as
the router does. If the input or quoted output rounds to zero, the quote fails
without updating the rule's baseline or starting its cooldown. Both the keeper
and the vault round the minimum output up to 30 decimal places to enforce
`max_slippage_bps`. For
example, a quote of 101 smallest units with a 1% limit requires at least 100.

The worker reads both reserves in one `getReserves` call and uses that pair
for price evaluation and quoting. It compares new baselines using the exact
reserve ratio. A move of exactly 100 basis points meets a 100-point trigger
even when the displayed price is rounded. Older baselines retain their stored
decimal value until refreshed. After a confirmed swap, the worker refreshes
the reserves before evaluating another rule for the same pair.

Rejected transactions and receipts reporting failed execution are recorded as
failed runs, with the transaction hash retained when available. These failures
do not advance the rule's price baseline or start its action cooldown.

## Interruption and Concurrency Recovery

Before broadcasting a swap, the service saves its exact signed bytes, hash,
and original RPC and chain in SQLite. Workers and API
evaluations sharing that database on one host serialize execution. A busy manual
evaluation returns `execution_busy`; event processing waits before advancing its
cursor. Only one transaction can remain unresolved across all rules.

Recovery runs on startup and at each polling interval, even without DEX events
or the original rule/signing key. It checks the saved hash and, when execution
is enabled, can rebroadcast only the same signed bytes, nonce, and deadline.
With `wallet.execute: false`, it checks receipts without broadcasting. A swap that was
signed but never sent ends as failed then. One that may have been sent ends as failed
once the chain's time is past its deadline and its nonce is still unused. Recovery never
signs a replacement while the original transaction's outcome is unknown.

Inspect `GET /runs` for `pending` status, the transaction hash, and
`details.recovery_error`. Confirmed success updates the run, clears
the baseline, and starts the cooldown atomically. The next observed price
becomes the new baseline, so a swap's own price impact cannot trigger the rule
again. Confirmed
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
an unknown execution into a failed one. With `wallet.execute: false`, the unused nonce
after the deadline settles it.

To establish expiry, recovery needs the original chain ID, a positive
integer height and a timestamp with an explicit time zone in the same
status response. The unused nonce must be confirmed at that height or
later. A malformed or inconsistent response keeps the swap pending.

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
and trade direction. Supply a nonblank keeper account at deployment and
whenever you change keepers. The keeper can call `execute_swap`. Output remains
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

The strategy vault checks the requested input against its limits before
rounding down to the source token's precision. It approves and charges the
budget for the rounded amount the router spends. The signed minimum output
stays unchanged. If a token debits more than the approved input, the trade
rolls back and the strategy keeps its remaining budget.

The strategy vault supports one pair, one direction, and plain
single-pair exact-input swaps. It does not support multi-hop or fee-on-transfer
routes, owner rotation, or cumulative-budget increases.

## Local Setup

Point `network.rpc_url` and `network.chain_id` at a trusted
[localnet or replica](/node/malachite-localnet). The network needs deployed
[DEX contracts](/node/local-dex-bootstrap), a usable pair, and BDS-backed
`con_pairs.Sync` history for the worker's persisted cursor. Manual evaluation
and receipt recovery use direct RPC reads.

```bash
cp config.example.yaml config.yaml
export XIAN_DEX_AUTOMATION_ADMIN_TOKEN="$(python3 -c 'import secrets; print(secrets.token_urlsafe(32))')"
uv run xian-dex-automation validate-config --config config.yaml
uv run xian-dex-automation serve --config config.yaml --host 127.0.0.1 --port 8787 --with-worker
```

Open `http://127.0.0.1:8787` for the administration UI. Select the intended
keeper credential before enabling execution. The worker starts with execution
disabled in a fresh configuration.

### Operational Logs

Worker and HTTP diagnostics use UTC timestamps, severity, component and safe
rule/transaction context. Repeated worker failures report an initial failure,
periodic counts and a recovery transition instead of logging every retry.
Private keys, raw signed transactions and arbitrary upstream exception text
are excluded; exception types, stack locations and safe numeric status remain.

Capture the service logs with your process supervisor. The service keeps
transaction outcomes in its durable run records independently of log expiry.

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

The localnet helper sets a minimum keeper balance of 100 XIAN by default.
Use `--keeper-gas-funding` to change this floor. Where the network permits,
the helper adds the fixed 10-chi swap margin
to the estimate. If that would exceed the transaction limit, the helper
uses only the remaining chi up to the limit. It reads
the limit, mode and rate from the [simulation](/api/dry-runs#reading-the-fee-policy)
or from committed state on older nodes.

On paid networks it raises the target balance to
`ceil(supplied_chi / chi_rate)` XIAN when that exceeds the floor. Free
networks need only the floor. Submission reuses the call plan and budget
from the estimate, including the quote and deadline.

Add one actual keeper-triggered vault swap for an end-to-end local test:

```bash
uv run --extra dev python scripts/bootstrap_strategy_vault.py \
  --execute \
  --execute-swap
```

By default the helper reads the first node's `rpc_port` from
`../xian-stack/.malachite-localnet/network.json` and uses the disposable
`founder.key` beside that file. For a localnet initialized under another
home, pass `--network /path/to/home/network.json` on each invocation.
Keep these keys local to the development network. A swap is reported as successful only after acceptance,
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
