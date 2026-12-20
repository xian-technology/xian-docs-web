# WebSocket Subscriptions

## Node Subscriptions

Connect to `/websocket` at the reported node RPC address for raw committed
block and transaction notifications. A default localnet exposes the first
node at `ws://127.0.0.1:37000/websocket`.

```json
{"jsonrpc":"2.0","id":1,"method":"subscribe","params":{"query":"xian.event='Tx'"}}
```

Wait for the matching `id` and an empty `result` before using the subscription
to confirm a transaction. A response containing `error` means the subscription
was refused. Transaction notifications reuse the request ID, carry hashes in
`result.events["tx.hash"]`, and include the execution result at
`result.data.value.TxResult.result`. The notification's `result.data.type`
is `xian/event/Tx` for transactions and `xian/event/NewBlock` for blocks.

The node accepts `xian.event='Tx'`, `xian.event='NewBlock'`, and exact contract
event filters such as `xian.event='Tx' AND Transfer.contract='currency'`.
To remove one filter, send `unsubscribe` with that same query. Use
`unsubscribe_all` to remove every filter on the connection.

## Dashboard Subscriptions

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
| `state_change_v2` | a matching state write from a committed transaction receipt |
| `state_change` | a state update from the event-based state subscription |
| `contract_event` | a subscribed `LogEvent` was emitted |

Subscriptions are connection-local and must be recreated after reconnecting.

## Receipt-Based State Subscriptions

Use `state_v2` for exact receipt keys. Exact matching is the default. Use
`"match":"prefix"` for a literal prefix. Characters such as `_`, `*`, `?`,
and `[` are literal in both modes.

```json
{"action":"subscribe","type":"state_v2","key":"con_token.balances:alice_bob"}
```

```json
{"action":"subscribe","type":"state_v2","key":"con_token.balances:","match":"prefix"}
```

```json
{
  "type": "state_change_v2",
  "key": "con_token.balances:alice_bob",
  "value": {"__fixed__":"999.5"}
}
```

Values use the execution receipt's JSON representation, including numeric
wrappers and `null`. The subscription includes any committed writes recorded
in a failed transaction's receipt, such as a fee debit. It reports transaction
receipt writes. Block-level writes outside those receipts have other read APIs.

## Event-Based State Subscriptions

The `state` subscription uses the node's `StateChange` event attributes.
The attribute naming convention can collapse distinct keys containing
underscores and separators. Use `state_v2` when key identity matters.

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
{"action":"unsubscribe","type":"state_v2","key":"con_token.balances:","match":"prefix"}
{"action":"unsubscribe","type":"event","contract":"currency","event":"Transfer"}
{"action":"unsubscribe_all"}
```

Every command returns `{"status":"ok", ...}` or
`{"status":"error", ...}`.
`list` includes `state_v2` filters when the connection has any. Event-based and
receipt-based state filters share the per-client state subscription limit.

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

Subscriptions are live. On Malachite, use WebSocket notifications to trigger
reads from [`/committed_blocks`](/api/#malachite-committed-history) when you need
guaranteed continuity. Save the cursor after processing the full page of
receipts, and resume the feed from that cursor after a disconnect. The block
height, transaction position, and event position identify a receipt event
within that chain. For indexed event cursors, use BDS event IDs and SDK watchers.

The dashboard is outside consensus. Restarting it drops subscriptions but does
not affect block production.

## Related Pages

- [BDS Indexed Queries](/api/bds)
- [xian-py](/tools/xian-py)
- [xian-js](/tools/xian-js)
