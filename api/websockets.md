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

## Indexed event filters

To receive incoming transfers for one account, send this JSON-RPC message to the
node's `/websocket`. Replace `bob` with the exact account identifier the contract
emits. No dashboard or BDS service is required.

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "subscribe",
  "params": {
    "query": "xian.event='Tx' AND Transfer.contract='currency' AND Transfer.to='bob'"
  }
}
```

| Select | Query |
| --- | --- |
| All committed blocks | `xian.event='NewBlock'` |
| All committed transactions | `xian.event='Tx'` |
| Every currency transfer | `xian.event='Tx' AND Transfer.contract='currency'` |
| Transfers from Alice to Bob | `xian.event='Tx' AND Transfer.contract='currency' AND Transfer.from='alice' AND Transfer.to='bob'` |
| Open orders for one account and ID | `xian.event='Tx' AND Order.contract='con_orders' AND Order.account='bob' AND Order.id='42' AND Order.open='True'` |

### Matching rules

Start with `xian.event='Tx'`, then the exact event name and `.contract`,
then zero to three distinct field equalities. Use the same event name on every
term and the literal separator ` AND `. Matching is case-sensitive. There are
no ranges, wildcards or `OR` operators. To watch two recipients, make two
subscriptions with different request IDs.

The node checks **one emitted event at a time**. If a transaction transfers
from Alice to Carol and from Dan to Bob, the Alice-to-Bob filter matches
neither transfer. Only fields declared with [`indexed(...)`](/smart-contracts/events)
can satisfy parameter predicates. A missing or unindexed field never matches.
For example, `currency.Transfer` indexes `from` and `to`. Adding
`Transfer.amount='10'` yields no matches, even if the amount is 10.
The node accepts a well-formed query without looking up a contract schema.

- Values compare as exact node attribute text. Strings preserve case and
  whitespace. Use `'42'` for an integer, `'True'` or `'False'` for a boolean,
  and canonical decimal text such as `'12.5'`. There is no type coercion or
  numeric comparison. Text `'42'` also matches an integer rendered as `42`.
  For binary or collection values use the exact published attribute text.
- Enclose values in single quotes. Inside quotes, escape an apostrophe as
  `\'` and a backslash as `\\`. Separators inside quotes are literal.
  Apply JSON escaping when sending the request. The SDKs handle both layers.
- Bare names contain ASCII letters, digits or underscores. Quote other
  names, for example `'New Order'.'token.id'='42'`. The first `.contract`
  selects the emitting contract. Use `.'contract'` for an indexed parameter
  also named `contract`. The signer and caller metadata never satisfy
  parameter filters.
- Malformed queries, repeated fields and excess predicates return JSON-RPC
  error `-32602`. No broader subscription is created. Each connection supports
  32 distinct subscriptions. Keep the entire request within 32 KiB.

### Reading a match

The node sends one notification per matching transaction per subscription.
The raw notification contains the **full transaction receipt**, including
other events. Treat filtering as a delivery optimization, never as access
control. Under `result.data.value.TxResult`, `matchedEventIndexes` lists
zero-based positions in the decoded receipt's `events` array, in emission
order. For example, `[0, 2]` selects the first and third events. The optional
synthetic `StateChange` in the raw attribute list does not count. Block and
unrestricted transaction subscriptions omit the list.

The [Python](/tools/xian-py#live-event-filters) and
[JavaScript](/tools/xian-js#live-event-filters) SDKs emit one result per matching
event. A listener receives no events from before the subscription started.
After a disconnect, use [BDS cursors](/api/bds) or retained committed receipts
to recover missed events. The [GraphQL API](/api/graphql) can filter historical
`dataIndexed` fields.

Send `unsubscribe` with the **same query string**, including term order and
quoting. Use `unsubscribe_all` to clear the connection. Reusing the same
query replaces its request ID and starts again at the current tip. A slow
consumer can be disconnected if it falls more than 64 blocks behind or a send
times out.

The node sends a WebSocket ping every 30 seconds and closes a connection that
answers neither of two. Browsers and the SDKs answer on their own.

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

For indexed parameters, use the [node endpoint](#indexed-event-filters).
Dashboard event subscriptions match contract and event names only.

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
