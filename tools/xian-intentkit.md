# xian-intentkit

`xian-intentkit` is a self-hosted IntentKit fork with Xian skills and optional
`xian-stack` integration. It can run scheduled or event-triggered agents that
read Xian state, call contracts, use DEX tools, and send notifications.

## When to Use It

Use IntentKit when a model should interpret a goal or choose a workflow. Use a
deterministic service such as [xian-dex-automation](/tools/xian-dex-automation)
when explicit rules fully define the action.

## Connect to a Node

Run IntentKit using its [deployment instructions](https://github.com/xian-technology/xian-intentkit#readme).
Point it to a reachable [Xian localnet](/node/malachite-localnet) or an approved
replica, and verify the RPC URL and chain identity before funding an agent
wallet. Use BDS when the agent needs indexed triggers.

The [IntentKit localnet payment test](/node/localnet-e2e#intentkit-payment-integration)
exercises the native Xian integration with a local seller and funded test wallets.

## Agent Setup

An operational agent needs:

- a configured LLM provider
- a reachable Xian node
- a dedicated wallet with a bounded balance
- only the skills required by its task
- a clear purpose and one or more triggers

BDS is recommended for indexed event triggers and resumable reads.

Typical workflow:

1. Start the frontend and API.
2. Create an agent and choose its model.
3. Define a narrow purpose and prohibited actions.
4. Enable only required Xian and notification skills.
5. Assign a dedicated wallet.
6. Add scheduled or Xian-event tasks.
7. Review autonomous chats and tool calls.

## Triggers

- Scheduled tasks run at configured intervals.
- Xian-event tasks react to matching indexed contract events.

Event-triggered tasks should confirm the indexed event and relevant current
state before submitting a transaction. If a workflow depends on DEX events,
deploy and seed the DEX product first; base local networks do not include it.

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
