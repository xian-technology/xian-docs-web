# xian-intentkit

`xian-intentkit` is a self-hosted IntentKit fork with Xian skills and optional
`xian-stack` integration. It can run scheduled or event-triggered agents that
read Xian state, call contracts, use DEX tools, and send notifications.

## When to Use It

Use IntentKit when a model should interpret a goal or choose a workflow. Use a
deterministic service such as [xian-dex-automation](/tools/xian-dex-automation)
when explicit rules fully define the action.

## Start with a native localnet

Prepare a [Malachite localnet](/node/malachite-localnet) through the init step.
Keep `xian-intentkit` alongside the stack and SDK checkouts. Docker is the default.
For experimental Podman support, export `XIAN_CONTAINER_RUNTIME=podman`
before starting the localnet. Use a Compose provider that supports
`!override`, additional build contexts, `--wait` and JSON status.
Set a model provider key in the shell, for example
`OPENROUTER_API_KEY`. From the workspace root, run the following commands
with the same home you initialized.

```bash
uv run --project xian-cli xian network localnet start --home ./malachite-dev --intentkit
uv run --project xian-cli xian network localnet status --home ./malachite-dev
```

Open [the local UI](http://127.0.0.1:38000). The API listens on loopback at
port `38080`. Check [readiness](http://127.0.0.1:38080/ready). Override the
ports with `--intentkit-port` and `--intentkit-api-port` at startup. Set
`XIAN_INTENTKIT_S3_PORT` to change the static file port from `39000`.
The stack checks the first validator's identity from the API container.
Use the `xian-localnet` wallet network. Indexed events require a BDS-enabled
node. The default development network supports direct RPC reads.

```bash
uv run --project xian-cli xian network localnet stop --home ./malachite-dev
```

Status and stop use the engine selected at startup. Keep using that engine
to access the same volumes on the next start. Stopping retains the volumes
and the private `intentkit/stack.env` under
the localnet home. Back up this file securely with the database. Its
`ENCRYPTION_KEYS` value is needed to unlock stored wallets. Keep the local
API on loopback because it has no login.

## Stack-managed Docker node

The stack backend accepts `--intentkit` on start, status and stop. It uses
the node's private Docker network, separate v4 volumes and settings in
`xian-intentkit/deployment-v4/stack.env`. Verify the chain identity before
funding a wallet.

The [IntentKit localnet payment test](/node/localnet-e2e#intentkit-payment-integration)
exercises the native Xian integration with a local seller and funded test wallets.

## Network profiles

IntentKit can use multiple networks at once. The stack supplies the localnet
settings automatically. To add a profile, export its RPC URL and chain ID
before starting IntentKit. The stack saves them in the private `stack.env`
file for later starts. Use an RPC address reachable from the containers.

For a standalone deployment, configure each network in the environment
shared by the API and event worker. For example, two nodes on loopback
could use these settings.

```dotenv
XIAN_LOCALNET_RPC_URL=http://127.0.0.1:27657
XIAN_LOCALNET_CHAIN_ID=xian-localnet-1
XIAN_DEVNET_RPC_URL=http://127.0.0.1:28657
XIAN_DEVNET_CHAIN_ID=<your-devnet-chain-id>
```

Replace `<your-devnet-chain-id>` with the chain ID reported by the second
node. The wallet and event forms then offer `xian-localnet` and `xian-devnet`.
Use the selected profile ID in an agent's `network_id`.

You can choose your own profile IDs. Start with `xian-` and use lowercase
letters, digits and single hyphens. To derive the environment prefix,
uppercase the ID and replace hyphens with underscores.

Keep the profile ID and chain ID stable for existing wallets and tasks,
even if the RPC URL changes. If a profile disappears,
restore the settings and restart the services. Keep the wallet backup
and encryption keys intact.

## Creating and backing up a wallet

IntentKit checks the node's chain ID and reads `_accounts.policy`. If either
check fails, resolve the connection or configuration error before retrying.

- **Strict networks (version 2)** use a new hybrid account. Fund it with a
  small amount and make a regular transfer to a known recipient. Wait for a
  successful receipt. This first transaction publishes the account keys
  the seller needs to verify x402 payments.
- **Networks with version 1 or no account policy** use Ed25519 wallets for
  ordinary transactions. Xian x402 payments require an active hybrid account.

Back up the wallet database and keep the corresponding `ENCRYPTION_KEYS`
securely and separately. The encrypted strict wallet contains the master seed
for both spending and recovery. Restoring it requires the original encryption
key. Keep previous keys available when rotating the keyring.

**Do not send more funds to an existing Ed25519 address on a strict chain.**
IntentKit keeps the address for balance checks. Creating a hybrid wallet gives
you a different address and leaves the old balance in place. A legacy address
can enroll only if genesis explicitly listed it and enrollment is still open.
Keep the old backup and check eligibility with the network operator.

## Agent Setup

An operational agent needs:

- a configured LLM provider
- a reachable Xian node
- a dedicated wallet with a bounded balance
- only the skills required by its task
- a clear purpose and one or more triggers

BDS is required for indexed event triggers and resumable event reads.

Typical workflow:

1. Start the frontend and API.
2. Create a dedicated Xian wallet on the team's Wallets page.
3. Create an agent and choose its model.
4. Define a narrow purpose and prohibited actions.
5. Enable only the required Xian and notification tools.
6. Add scheduled or Xian-event tasks.
7. Review autonomous chats and tool calls.

## Triggers

- Scheduled tasks run at configured intervals.
- Xian-event tasks react to matching indexed contract events.

To run a task for incoming payments, open **New Task**, choose **Xian event**,
and set the contract to `currency` and the event to `Transfer`. Select **Add
filter**, enter `to` as the field and paste the recipient's account identifier
as the exact value. Add `from` to restrict the sender too. Choose the target
agent, enter a prompt, and save. Create a new task to change the event source
or filters.

The corresponding task request includes this object. Replace `bob` with
the recipient's actual identifier.

```json
{
  "xian_event": {
    "network_id": "xian-localnet",
    "contract": "currency",
    "event": "Transfer",
    "filters": {"to": "bob"}
  }
}
```

Omit `filters` to receive every occurrence of that contract event. You can
specify up to three distinct indexed field names, each up to 128 characters.
Values are exact, case-sensitive strings of up to 1,024 UTF-8 bytes. All
fields must match the same event. A missing or unindexed field such as
`currency.Transfer.amount` never matches. See the [event matching rules](/api/websockets#indexed-event-filters)
for value formats.

The node applies the same filters to [live notifications](/api/websockets#indexed-event-filters)
and [BDS replay](/api/bds#filtered-event-pages). Tasks with identical
subscriptions share a live feed and keep their own cursors. Use a node and
Python SDK that support both paths. There is no unfiltered fallback.
IntentKit still evaluates cooldowns and DEX price thresholds.

When a matching transaction arrives, the listener checks BDS and briefly retries if
indexing is still in progress. It saves the matching event in PostgreSQL and
wakes the scheduler through Redis. The agent can start as soon as a run slot
is free. Each task runs one event at a time.

The listener resumes from its saved Redis cursor after a restart. The
scheduler also checks PostgreSQL on startup and once a minute to recover
pending events if a notification was missed. Repeated notifications do not
replay a claimed event. Check execution history for model errors since a
failed model response does not automatically retry the event.

Event-triggered tasks should confirm the indexed event and relevant current
state before submitting a transaction. If a workflow depends on DEX events,
[create a pool with liquidity](/node/local-dex-bootstrap) first. A local network
starts with the DEX contracts but without a pool.

## Safety

- Do not give an agent a general-purpose funded wallet.
- Enforce limits in wallet funding, enabled skills, contract configuration,
  and task settings rather than relying only on prompt text.
- Keep secrets in the service's configured secret surfaces.
- Require human review for high-value, governance, or irreversible actions.
- Record tool calls and reconcile submitted transactions with finalized
  receipts.

## Related Pages

- [xian-py](/tools/xian-py)
- [xian-dex-automation](/tools/xian-dex-automation)
- [Local DEX Bootstrap](/node/local-dex-bootstrap)
