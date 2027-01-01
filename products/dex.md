# Xian DEX

Use SnakX to trade tokens and provide liquidity on Xian. The
[DEX repository](https://github.com/xian-technology/xian-dex) contains the
automated market maker, its contract bundle and the web app. For automated
trades see [DEX automation](/tools/xian-dex-automation).

```mermaid
flowchart TD
  Source["Contract sources"] --> Bundle["contract-bundle.json"]
  Bundle --> Bootstrap["scripts/bootstrap_dex.py"]
  Bundle --> CLI["xian-cli bundle validation"]
  Bootstrap --> Chain["Running Xian network"]
  Web["SnakX web frontend"] -->|reads through SDK| Chain
  Web -->|writes through wallet provider| Wallet["Xian wallet"]
  Wallet --> Chain
  Chain --> Events
  Events["DEX events"] --> Automation["xian-dex-automation"]
```

## On-Chain Contracts

The bundle defines three named contracts and a template for each pair’s LP token.

| Contract | Role |
|----------|------|
| `con_pairs` | pair factory, reserve bookkeeping, and LP mint/burn (total-supply) logic |
| `con_dex` | router-style liquidity and swap entrypoints |
| `con_dex_helper` | convenience helper around the router for single-pair buy/sell flows |
| `con_lp_token` | XSC-0001-compatible LP token template; each pair binds its own instance, which holds the per-account LP balances and approvals |

Behavior worth knowing before integrating:

- One account owns the DEX and receives the protocol fees. `con_pairs` stores it
  and `con_dex` reads it from there. The owner names a successor with
  `con_pairs.change_owner(new_owner)`, who takes over with `accept_ownership()`.
  Until then the owner can stop it with `cancel_ownership_transfer()`.
- Pair balance crediting is router-driven; unsolicited token transfers into
  `con_pairs` are not attributed to any pair.
- The standard swap fee path is 30 bps. Signers approved by the DEX owner can be
  flagged with `set_zero_fee_trader(...)` for zero-fee routing through the
  router; direct pair swaps stay on the standard fee path.
- The owner's calls to `con_pairs.enableFee(...)` advance the protocol-fee
  epoch. Each pair establishes a fresh `kLast` baseline at its next liquidity
  event, so fee-off growth is not charged retroactively after re-enabling.
- Every pair binds an XSC-0001 LP token contract. The DEX owner registers
  the canonical LP token with `registerLpToken(tokenA, tokenB, lpToken)` before
  the pair exists. `createPair(tokenA, tokenB)` and router auto-creation during
  `addLiquidity` use the registered token; an optional `lpToken` argument is
  accepted only when it matches that registration.
- `registerLpToken` accepts only an unchanged `con_lp_token` whose minter is
  `con_pairs` and which was deployed without a contract owner. It compares the
  hash of the token's canonical source and refuses anything else with
  `SNAKX: INVALID_LP_TOKEN`, so the DEX owner cannot take what a new pair
  receives. If a later compiler version changes the canonical source, no new LP
  token can be registered until governance updates `con_pairs`. Existing pairs
  keep working.
- LP transfers, approvals, and mint recipients require lowercase hexadecimal
  public keys or exact named accounts. Public keys with uppercase letters
  or surrounding whitespace are rejected before updating the LP ledger.
- `con_pairs.getPoolSnapshot(pair)` returns one committed view of a pool's
  token IDs, reserves, and total LP supply. The supply includes the protocol fee
  that the next deposit or withdrawal mints first. SnakX uses that view to refresh
  quotes before submitting a swap or liquidity transaction.
- SnakX scopes transaction history to the active chain and wallet account.
  If either changes during liquidity approvals, the remaining steps stop.
  Confirmed approvals stay visible in the history for their original account.
- An account's LP balance and allowances live in that pair's bound
  `con_lp_token` instance — read `<lpToken>.balances` / `<lpToken>.approvals`,
  not `con_pairs`. To remove liquidity, approve the router (`con_dex`) on the LP
  token (`<lpToken>.approve(amount, to="con_dex")`) and then call
  `removeLiquidity(...)`. Resolve the per-pair LP token from
  `con_pairs.pairs[pair_id, "lpToken"]` (or `con_pairs.lpTokenFor(pair)`).
- Fee-on-transfer tokens need no registration. Every swap calculates from what
  arrived, and the `...SupportingFeeOnTransferTokens` swaps do the same as the
  plain ones. When less arrives than was sent, the router sets
  `con_dex.fee_on_transfer_tokens[token]`, usually in the first deposit. Read
  the flag to know that a reserve quote leaves out the token's fee. A flagged
  token cannot be the bridge of a multi-hop route. The router and helper
  reject a transfer that debits the sender for more than the chosen input.
  A fee deducted from the recipient's credit still reduces the amount
  available for the swap.
- Use each liquidity pool at most once in a route. Quotes and swaps reject
  repeated pairs with `SNAKX: INVALID_PATH`, even when another hop separates
  them or the second swap runs in reverse. A route can return to its starting
  token through distinct pools.
- A swap payout or liquidity withdrawal can debit the pool only up to the
  amount owed for each token. If a token charges the pool an extra fee, the
  transaction rolls back. The reserves and LP balances stay unchanged.
- `addLiquidity(...)` moves a fee-on-transfer token first and takes only as much
  of the other token as matches what arrived. The first deposit into a pool uses
  both amounts in full, so the opening price follows the amount after the fee.
- Tokens exposing `get_metadata().precision` route with precision-aware
  settlement. The router compares actual swap and liquidity receipts against
  signed minimums without rounding the minimums down. Swaps return the amount
  credited to the recipient.
- `con_dex_helper` requires an explicit absolute `deadline` value and a price
  bound signed by the caller, derived off-chain from a fresh quote plus the
  caller's slippage tolerance (a bound computed inside the transaction would
  follow a manipulated price):
  - `buy(buy_token, sell_token, amount, max_input, deadline)` quotes and pulls
    the minimum input for at least `amount` of pool output. It reverts if the
    input exceeds `max_input` or the pool output falls short. A transfer fee on
    the output token can reduce the recipient's receipt. Approve `max_input`
    of `sell_token` to `con_dex_helper`.
  - `sell(sell_token, buy_token, amount, min_out, deadline)` reverts with
    `SNAKX: INSUFFICIENT_OUTPUT_AMOUNT` when the recipient would receive less
    than `min_out`. The helper rounds the input down to the token's precision.
    For example, selling 2.99 units of a whole-unit token spends 2 and leaves
    0.99 in your wallet. Approve the rounded amount to `con_dex_helper`.
    The full `min_out` still applies.
  - Both bounds must be positive. Both functions return
    `(input_spent, output_received)`. If a transfer fee leaves the helper
    with a fraction the router cannot spend, the entire swap reverts.
    Use a supporting-fee router swap directly to avoid the extra transfer.

## SnakX Web Frontend

The SnakX frontend (`web/`, Vite + React + TypeScript) talks to the canonical
contract names through `@xian-tech/client` for reads, consumes
`@xian-tech/dex` for deterministic route and transaction planning, and uses the
connected wallet, a browser extension or a phone through WalletConnect, for
writes:

| Route | Purpose |
|-------|---------|
| `/swap` | quote and execute swaps with live price impact, slippage, deadline, and approval handling |
| `/pools` | searchable, sortable list of every pair with reserves and mid-prices |
| `/pools/:id` | pair detail: live candlestick chart (1m–1W, built on the node's `/dex_candles` BDS endpoint), reserves, prices, LP balance, and pool share |
| `/liquidity` | add/remove liquidity, new-pair creation, router and LP-token approvals |
| `/portfolio` | all token balances plus every LP position |

A swap supplies its simulated chi plus 10. Swaps that land first change the
pool, and on a pool with few trades that can raise the cost by up to 10 chi. If
a swap still runs out of chi, SnakX says that the chain state changed. Review
the quote and try again. Liquidity changes use the wallet's 2-chi margin.

For a flagged fee-on-transfer token, SnakX simulates the swap, deposit, or
withdrawal on the node and sets the minimums from the amounts that arrive after
the fee. The slippage setting then covers price changes only. The simulation
needs the approval, so until then a swap shows the amount before the fee and
says so.

The portfolio lists the tokens the node's index knows and then asks each token
for its balance, which includes rewards the index does not see yet.

The frontend waits for a successful approval receipt before sending a dependent
liquidity transaction. A submission with a hash stays pending while its
execution outcome is being checked.

On a pair page, pan left or choose **Load older candles** to load more trade
history while keeping your place on the chart. Candles show executed trade
prices and volume. Blank slots mark periods with no trades, with one slot
per idle period. The last trade time comes from its indexed block. If a
refresh fails, the chart keeps the last loaded data and shows a status message.

```bash
cd xian-dex/web
npm install
npm run dev
```

For a hosted frontend, set `VITE_XIAN_RPC_URL` to the operator's HTTPS RPC
endpoint at build time (`npm run build`). The default remains localhost for
development. `VITE_XIAN_NETWORK_LABEL` optionally labels the deployed network
in the footer. Label test networks clearly. Set `VITE_XIAN_TOKEN_CONTRACTS`
to a comma-separated list of deployed token contracts to show them in the token
picker alongside XIAN. Settings saved in the browser
override the build's RPC default. These variables are public frontend data,
so never include signing keys or other secrets.

Serve the generated `dist/` directory with an `index.html` fallback for client
routes. The wallet must also use the same chain and a reachable RPC;
changing the frontend RPC does not reconfigure the wallet.

## Installing The DEX

Run from `xian-dex` with `xian-stack` beside it. Set `XIAN_KEY_FILE`
to the funded key from the [standard localnet](/getting-started/deploying#connect-to-localnet).

```bash
uv run --project ../xian-cli xian contract bundle validate contract-bundle.json
uv run python scripts/bootstrap_dex.py --recipe local-demo --rpc-url "$XIAN_NODE_URL" --deployer-key-file "$XIAN_KEY_FILE"
```

A localnet already has the DEX contracts from its genesis block, owned by its
founder. The `core` recipe deploys only the DEX contracts, where they are missing;
`local-demo` also seeds a demo token and liquidity for local testing. For a stack-managed localnet, see
[Local DEX Bootstrap](/node/local-dex-bootstrap).

Both recipes supply each transaction's simulated chi plus the SDK margin. The
bundle's `default_chi` values are manifest information, not budgets: supplying
them would pay half of the unused chi.

## Machine-Readable Interface

The repo's `dex-interface.json` describes exported signatures, defaults,
read/write roles, events, errors and transaction safety policies. It is checked
against the sources and hash-pinned bundle by `scripts/validate_contracts.py`.
Use it to discover calls; retain independent simulation, review and signing.

## Reading DEX State From SDKs

For reusable TypeScript route enumeration, quotes, price impact, slippage,
deadlines, and ordered approval/swap call plans, use the exact fixed-point Xian DEX V2
adapter from `@xian-tech/dex`. The package keeps protocol-neutral routing and
constant-product math separate from this contract ABI. Callers supply current
pair reserves and own RPC reads, simulation, signing, and submission. See
[xian-js](/tools/xian-js#dex-planning) for an example.

```python
from xian_py import Xian

with Xian("http://127.0.0.1:37000") as client:
    pair = client.contract("con_pairs").call(
        "pairFor", tokenA="currency", tokenB="con_dex_demo_token",
    )
    quote = client.contract("con_dex").call(
        "getAmountsOut", amountIn=10, src="currency", path=[pair],
    )
```

```ts
import { XianClient } from "@xian-tech/client";

const client = new XianClient({ rpcUrl: "http://127.0.0.1:37000" });
const pair = await client.contract("con_pairs").call("pairFor", {
  tokenA: "currency",
  tokenB: "con_dex_demo_token",
});
```

## Agent Event Delivery

`xian-mcp-server` exposes two complementary DEX event tools:

- `dex_wait_live_event` opens a bounded node WebSocket wait. It sees
  finalized events with low latency and does not require BDS. Start it before
  the activity being observed.
- `dex_list_events` reads BDS-indexed history with an `after_id` cursor. Use it
  for replay, restart recovery, and reconciliation after a disconnect.

Live delivery is non-durable: an event finalized before subscription, during a
disconnect, or while the MCP server is restarting can be missed. Agent services
that must not miss events should use the live wait for responsiveness and the
indexed cursor for recovery rather than treating either one as a replacement
for the other.

## Deployment Readiness

The contracts and the bootstrap are tested. An operator who deploys an own
copy should add independent review, workload testing, monitoring and incident
planning before it holds material value.

## Related Pages

- [Products overview](/products/)
- [xian-dex-automation](/tools/xian-dex-automation)
- [Local DEX Bootstrap](/node/local-dex-bootstrap)
