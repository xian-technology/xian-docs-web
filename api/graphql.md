# GraphQL (BDS)

GraphQL in Xian is an optional convenience layer over the BDS Postgres
database.

It requires BDS and a separately configured GraphQL service.

## What It Runs On

The maintained stack uses PostGraphile v5's standard Amber preset over the BDS
database, with connection filtering and aggregates. Configuration uses v5
behaviors and server settings directly.

The generated API follows v5 conventions:

- `id` is the global GraphQL object identifier; a database column named `id`
  appears as `rowId`. For example, event pagination uses `ROW_ID_ASC` and
  `filter: {rowId: {greaterThan: $afterId}}`, with `$afterId: BigInt!`.
- JSONB fields return native JSON values. Tagged decimals and large integers
  inside them retain the V2 `__fixed__` and `__big_int__` representations.
- Available filters, ordering and reverse relations follow database privileges
  and indexes. Inspect the generated schema for the fields exposed by a node.

The BDS schema explicitly enables native v5 filtering on the GIN-indexed
`events.data_indexed` column. For example,
`filter: {dataIndexed: {contains: {to: "some_address"}}}` selects matching
event JSON. Token-catalog filtering uses the indexed `contracts.xsc001` flag.

The Python SDK keeps its public numeric `IndexedEvent.id`; its GraphQL queries
alias `rowId` to that response name and pass bigint cursors as strings.

That means GraphQL is:

- generated from the indexed database schema
- useful for exploratory and history-heavy queries
- outside the deterministic consensus path

The Stack PostGraphile configuration uses port `5000`. A default native
localnet starts the consensus and application processes. Configure BDS and
start the query service separately when you need GraphQL.

## Endpoint And Browser UI

With the local GraphQL sidecar running, use:

```text
GraphQL endpoint: http://127.0.0.1:5000/graphql
Browser UI:       http://127.0.0.1:5000/graphiql
```

The browser UI may be branded Ruru. It is the interactive GraphiQL-compatible
client for the same `/graphql` endpoint.

To run a parameterized example in the browser UI:

1. Paste the `graphql` block into the Operation Editor.
2. Open the **Variables** panel below the editor.
3. Paste the matching `json` block into that panel.
4. Replace example values with hashes or heights returned by the same node.
5. Execute the operation.

Do not paste the variables JSON into the Operation Editor. An error such as
`Variable "$hash" of required type "String!" was not provided` means the
Variables panel is empty or does not contain the declared variable.

A successful lookup can return `null` when that hash or height is not present
in this node's BDS database. That is different from a GraphQL validation error.
Use the collection queries below to discover values indexed by the node before
running the corresponding lookup query.

## Deployment Posture

When using the `xian-stack` PostGraphile configuration:

- GraphQL is available only on nodes with BDS enabled
- it binds to `127.0.0.1` by default
- expose the query service separately from validator RPC and set an explicit
  access policy on the query host or proxy
- it runs against a dedicated read-only Postgres role, not the primary BDS
  owner account
- generated default mutations are disabled in the stack PostGraphile preset
- simple collection fields are omitted so table browsing uses connection-style
  pagination
- the PostGraphile request body size is capped, and the dedicated database role
  has a statement timeout
- public query mode places a readiness proxy on the only listening port.
  It checks read access to required tables and verifies the index against
  the node before forwarding a request
- public query mode requires `first` or `last` on connections and bounds page
  sizes, offsets, depth and operation cost. Grouped aggregates are available
  on private endpoints
- public query mode refuses an answer above 32 MiB with the error code
  `QUERY_LIMIT`. Request fewer rows or fewer large fields such as contract
  source

## Availability

Use `GET /readyz` on the public GraphQL service for routing. HTTP 200 means
the schema is available and the last check for that request succeeded.
The proxy also checks each GraphQL request independently. During startup,
block publication, indexing lag, or loss of the database or RPC, clients
may receive HTTP 503 with `Retry-After: 1`. Retry reads after the indicated
delay with backoff. Never serve a cached result in place of a 503.

A verified index can still be behind the node. The public gate requires
a synced node, a healthy follower and matching database identity and metadata.
The index and committed history must agree on height, block ID and
application hash. See
[operating the service](/node/managing#public-graphql) for deployment details.

## What It Is Good For

GraphQL is most useful when you want:

- flexible filtering over indexed blocks, transactions, events, or state
  history
- one endpoint for explorer or analytics-style read patterns
- generated schema introspection for query tooling

## What It Is Not

GraphQL is not:

- the authoritative source of current state
- required to run a validator
- a substitute for node RPC or direct ABCI query when you need the core
  node contract

## Consistency Model

GraphQL inherits the indexed-read consistency model of BDS.

That means:

- blocks finalize first
- BDS indexes them asynchronously
- GraphQL reflects the indexed database once that work is done

So it is normal for GraphQL to lag slightly behind the most recent finalized
block during catch-up or recovery.

## Practical Guidance

- use node RPC and direct ABCI query for canonical state and submission
  flows
- use GraphQL when indexed querying is more important than absolute immediacy
- inspect the generated schema directly instead of hard-coding assumptions about
  every table-derived field name
- prefer bounded connection queries, especially on a publicly reachable endpoint

## Common Queries

### Find a DEX market and read its history

Pass the two token contracts in either order. Use `allDexMarkets(first: 20)`
to discover markets, or `dexMarketByPairId` if you know the pair ID.

```graphql
query MarketHistory($a: String!, $b: String!, $after: Cursor, $before: Datetime) {
  dexMarket(tokenA: $a, tokenB: $b) {
    pairId
    token0
    token1
    indexedHeight
    latestReserves { reserve0 reserve1 blockHeight blockTime }
    stats24H { asOf tradeCount volumeToken0 volumeToken1 }
    trades(first: 25, after: $after) {
      nodes {
        eventId txHash eventIndex blockHeight blockTime
        amount0In amount1In amount0Out amount1Out
      }
      pageInfo { hasNextPage endCursor }
    }
    candles(intervalSeconds: 300, pageSize: 100, before: $before) {
      indexedHeight
      nextBefore
      items { bucketStart bucketEnd open high low close volumeToken0 volumeToken1 tradeCount }
    }
  }
}
```

Set `a` and `b` to token contract names on the queried chain. Omit `after` and
`before` on the first request. Each fill is one pool execution. A routed
transaction may produce multiple fills with the same transaction hash and
distinct event IDs. Exact decimal amounts and GraphQL `BigInt` values travel
as strings. Use `startTime` and `endTime` to filter fills by an inclusive
start and exclusive end.

Trades are newest first. Pass `pageInfo.endCursor` to `after` while
`hasNextPage` is true. Candles are chronological and include buckets with
fills. Pass `nextBefore` to `before` to fetch older candles. Candle prices
are token1 per token0. `stats24H` ends at the indexed tip's chain time, and
the latest reserves include the height of their source event. Use direct
contract reads for live quotes and execution decisions.

### Transactions and blocks

Transaction rows use the generated PostGraphile field name `hash`. The direct
ABCI BDS and SDK surfaces expose the same value as `tx_hash` or `txHash`.

Start by listing recent transactions. This query does not require variables:

```graphql
query RecentTransactions {
  allTransactions(first: 20, orderBy: BLOCK_HEIGHT_DESC) {
    nodes {
      hash
      blockHeight
      contract
      function
      success
    }
  }
}
```

Copy a returned `hash` into the Variables panel for the lookup query:

```graphql
query TransactionByHash($hash: String!) {
  transactionByHash(hash: $hash) {
    hash
    blockHeight
    sender
    contract
    function
    success
    chiUsed
  }
}
```

Variables:

```json
{
  "hash": "<hash-from-all-transactions>"
}
```

List recent blocks before looking up one height. This query does not require
variables:

```graphql
query RecentBlocks {
  allBlocks(first: 10, orderBy: HEIGHT_DESC) {
    nodes {
      height
      blockHash
      txCount
    }
  }
}
```

Block heights are generated as `BigInt`. Pass height variables as strings so
clients do not lose precision for heights above their safe integer range:

```graphql
query BlockByHeight($height: BigInt!) {
  blockByHeight(height: $height) {
    height
    blockHash
    txCount
  }
}
```

Variables:

```json
{
  "height": "<height-from-all-blocks>"
}
```

## Related Pages

- [BDS Indexed Queries](/api/bds)
- [REST API](/api/rest)
- [WebSocket Subscriptions](/api/websockets)
- [Runtime Features](/node/runtime-features)
