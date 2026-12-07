# WebSocket Subscriptions

The optional dashboard exposes `/ws` for live blocks, node status, state
changes, and contract events.

```js
const ws = new WebSocket("ws://127.0.0.1:8080/ws");
```

The stack and a directly started dashboard process use port `8080` by default.

## Architecture

```mermaid
flowchart TD
  App["App, wallet, or explorer"]
  Dashboard["Dashboard /ws<br/>subscription filters and routing"]
  Node["Node /websocket<br/>NewBlock and Tx subscriptions"]
  ABCI["xian-abci FinalizeBlock<br/>state changes and contract events"]
  Runtime["xian_vm_v2 contract execution"]

  App -->|"subscribe and unsubscribe"| Dashboard
  Dashboard -->|"persistent subscriptions"| Node
  Runtime --> ABCI -->|"committed execution events"| Node
  Node -->|"block and transaction events"| Dashboard
  Dashboard -->|"matching live messages"| App
```

## Message Types

| Type | Meaning |
| --- | --- |
| `new_block` | a committed block; broadcast to every client |
| `node_status` | dashboard connection status for the node |
| `state_change` | a subscribed state key changed |
| `contract_event` | a subscribed `LogEvent` was emitted |

Subscriptions are connection-local and must be recreated after reconnecting.

## State Subscriptions

```json
{"action":"subscribe","type":"state","key":"currency.balances:alice"}
```

Keys support `fnmatch` wildcards:

```json
{"action":"subscribe","type":"state","key":"currency.balances:*"}
```

Response message:

```json
{
  "type": "state_change",
  "key": "currency.balances:alice",
  "value": "999.5"
}
```

State values are encoded as strings; parse numeric values with a
precision-preserving client.

## Event Subscriptions

```json
{
  "action": "subscribe",
  "type": "event",
  "contract": "currency",
  "event": "Transfer"
}
```

Omit `event` for every event from the matching contract. Both fields support
wildcards. The dashboard preserves event names and attribute text from the node.

```json
{
  "type": "contract_event",
  "contract": "currency",
  "event": "Transfer",
  "signer": "alice",
  "caller": "alice",
  "data": {"from":"alice","to":"bob","amount":"100"}
}
```

## Manage Subscriptions

```text
{"action":"list"}
{"action":"unsubscribe","type":"state","key":"currency.balances:alice"}
{"action":"unsubscribe","type":"event","contract":"currency","event":"Transfer"}
{"action":"unsubscribe_all"}
```

Every command returns `{"status":"ok", ...}` or
`{"status":"error", ...}`.

## Minimal Client

```js
const ws = new WebSocket("ws://127.0.0.1:8080/ws");

ws.addEventListener("open", () => {
  ws.send(JSON.stringify({
    action: "subscribe",
    type: "event",
    contract: "currency",
    event: "Transfer",
  }));
});

ws.addEventListener("message", ({ data }) => {
  const message = JSON.parse(data);
  if (message.type === "contract_event") {
    console.log(message.data);
  }
});
```

## Limits and Delivery

The dashboard applies configurable limits for total clients, clients per
address, state and event subscriptions, inbound message size, and queued
outbound messages. A slow consumer can lose its connection; reconnect and
resubscribe.

Subscriptions are live. To resume on Malachite, persist the last processed
height and page through [`/committed_blocks`](/api/#malachite-committed-history)
after reconnecting. Use the block height, transaction position, and event
position to deduplicate observations. For indexed event cursors, use BDS event
IDs and SDK watchers.

The dashboard is outside consensus. Restarting it drops subscriptions but does
not affect block production.

## Related Pages

- [BDS Indexed Queries](/api/bds)
- [xian-py](/tools/xian-py)
- [xian-js](/tools/xian-js)
