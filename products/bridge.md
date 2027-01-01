# Solana Bridge

The bridge moves tokens between
Solana and Xian. It is a service run by an operator, not a contract: the operator
holds the original tokens and controls minting and burning of the wrapped ones.
Use a bridge only if you trust its operator.

## Send Tokens

1. Open the bridge website and choose a token, the direction, the amount and the
   recipient.
2. Pay from a connected wallet, or send the exact amount to the address shown.
   Each address is for one transfer.
3. Follow the transfer on its page. The bridge waits until the deposit is final,
   moves or burns it, and pays out on the other chain.

| What happened | Result |
| --- | --- |
| Nothing arrived in time | The transfer expires. Open it again from its page. While the bridge is paused, only its operator can. |
| Too little arrived | It is paid out if it covers the minimum and the fee. Otherwise it stays at the address for a refund. |
| A little too much arrived | The quoted amount is paid. An excess below the token's minimum is kept. |
| The bridge cannot pay | The deposit stays at the address. Continue later or ask the operator for a refund. |

The operator sets the fee, the rate, the minimum and the limits per token. They
are fixed for a transfer when it is created:

```text
payout = (amount received - fee) * rate, rounded down to the smallest unit
```

## How a Transfer Moves

```mermaid
flowchart LR
  Created --> Deposited --> Secured["Moved or burned"] --> Paying["Paid or minted"] --> Completed
  Created --> Expired --> Refunded
```

A token is native on one chain and wrapped on the other. The bridge keeps the
native side in its wallet, and mints and burns the wrapped side. A wrapped
token on Xian follows [XSC-0004](/smart-contracts/standards/xsc-0004).

Every transaction is signed and stored before it is sent. A retry sends the same
bytes again. The bridge signs a new payout only after an operator asks for it and
the chain has proved that the earlier one failed or can no longer land.
When a Xian receipt is delayed, the bridge checks block history against
both the configured chain ID and the signed transaction. After an upgrade,
it can rescan blocks covered by an older search that found no payout.
Keep the original chain's history available during recovery.

## API

| Endpoint | Purpose |
| --- | --- |
| `GET /api/bridge` | tokens, fees, rates, limits, capacity and whether the bridge is paused |
| `POST /solana_to_xian`, `POST /xian_to_solana` | create a transfer and get a deposit address and a `resume_token` |
| `GET /api/transfers/{deposit_address}` | status and transaction links |
| `POST /solana_to_xian_resume`, `POST /xian_to_solana_resume` | open an expired transfer again |
| `POST /api/wallet/solana_deposit_message` | unsigned message to pay from a Solana wallet |
| `GET /health` | state of the database, the worker, both chains and the fee balances |

```bash
curl -s "$BRIDGE_URL/solana_to_xian" \
  -H 'Content-Type: application/json' -H 'Idempotency-Key: order-1001' \
  -d '{"token_contract":"<solana mint>","token_amount":"25","xian_address":"<address>"}'
```

- Send the amount as a decimal string.
- `Idempotency-Key` is required, with up to 128 characters and without `|`. A
  retry with the same data returns the same transfer while it is open. Changed
  data or a finished transfer returns `409`.
- `503` means the bridge is paused, a chain cannot be reached or a payout is not
  covered. Nothing was created, so retry with the same key.

## Run a Bridge

The repository is private. The commands and links in this section need access to it.

Try it first without any chain. The demo uses built-in models of both chains.

```bash
git clone https://github.com/xian-technology/xian-bridge.git
cd xian-bridge
uv sync
uv run python scripts/demo_server.py --port 8000
```

For a real deployment, read the
[repository guide](https://github.com/xian-technology/xian-bridge#readme). These
points matter most:

- **Two processes.** The API needs public keys only. The worker holds the private
  keys. Production uses PostgreSQL.
- **Finality.** Use `finalized` as the Solana confirmation level and add
  independent observer nodes.
- **Xian node.** Use an archival node. The bridge reads committed blocks to prove
  that a payout cannot land, and pruning removes them.
- **Network fees.** The worker reads the [simulation fee policy](/api/dry-runs#reading-the-fee-policy)
  or checks committed state before signing. It limits the extra chi to the
  network cap. On a free network, the worker skips the XIAN network fee
  top-up. The operator’s bridge fee still applies.
- **Strict accounts.** A network with strict accounts needs
  [two settings](https://github.com/xian-technology/xian-bridge/blob/main/docs/OPERATIONS.md#strict-xian-network):
  the account policy, and an encrypted backup for the bridge wallet. Every deposit then
  gets a new account at once, without a registration or an extra fee.
- **Changing a token pair.** Pause the workers and finish open transfers first.
- **Restoring a backup.** An old database can pay a transfer twice. Follow the
  [restore guide](https://github.com/xian-technology/xian-bridge/blob/main/docs/RESTORE.md)
  before you start a worker.

The console at `/admin` pauses the bridge, edits tokens and limits, and offers
retry and refund for transfers that need attention.

## Related Pages

- [XSC-0004: Wrapped Token](/smart-contracts/standards/xsc-0004)
- [Account Security](/concepts/account-security)
- [Pruning and Retention](/node/pruning)
