# Streaming Payments

Use [`con_stream_payments`](https://github.com/xian-technology/xian-contracts/tree/main/contracts/stream-payments) to stream an existing token. Deploy it alongside the token contract.

## What The Package Does

`con_stream_payments` creates time-based escrowed streams against an external
token contract.

Each stream:

- escrows the full budget up front
- lets value accrue over time
- lets the sender or receiver claim the accrued portion
- lets the sender shorten the stream and recover the unvested refund
- lets the receiver forfeit the unvested part of the stream
- supports relayed creation with an XSC-0002 token
- exposes `claimable_amount(...)` and `stream_info(...)` read helpers for
  clients

## Token Dependency

The streamed token contract must expose:

- `transfer(amount, to)`
- `transfer_from(amount, to, main_account)`
- `balance_of(address)`

`con_stream_payments` validates that interface before using the token.
Funding must debit the sender and credit escrow by exactly the required
amount, including when a relayer uses a permit. A transfer fee on either
side or a transfer that moves nothing rolls back the deposit, even if the
contract already holds funds for other streams.
Claims and refunds also require exact transfers. The escrow must lose the
settlement amount and the recipient must receive the same amount. If either
balance does not match, the call rolls back and the amount remains unsettled.
Choose a token that makes exact transfers on both legs.

Receivers that are public keys use 64 lowercase hexadecimal characters.
Mixed- or uppercase keys are rejected; named contract receivers remain valid.
The stream escrow contract cannot be its own receiver.

## Core Flow

1. deploy `con_stream_payments`
2. approve the stream-payments contract on the token contract when escrow
   funding requires `transfer_from`
3. create the stream with start time, close time, receiver, and rate
4. call `balance_stream(...)` as time passes
5. finalize, shorten, or forfeit the stream as needed

Encode `begins`, `closes`, permit deadlines, and close-time updates as
`YYYY-MM-DD HH:MM:SS`.

## Example budget

For a stream of 2 tokens per second over one minute, approve 120 tokens
for `con_stream_payments`. Wait for the approval receipt before the sender
calls `create_stream`. Use an actual receiver address and a start time
appropriate for your chain.

```json
{
  "token_contract": "currency",
  "receiver": "<recipient-address>",
  "rate": 2,
  "begins": "2030-01-01 12:00:00",
  "closes": "2030-01-01 12:01:00"
}
```

Save the returned stream ID. At chain time `12:00:15`, `claimable_amount`
is 30 tokens if nobody has claimed. Either party can call `balance_stream`
to pay the receiver. A successful claim of 30 leaves 90 tokens in escrow
for this stream. Budget for transaction fees separately.

## Relaying a stream with one permit

For a trusted [XSC-0002 token](/smart-contracts/standards/xsc-0002), the
sender can sign once and let a relayer open the stream. The token grants
the exact deposit to the stream contract, which spends it in the same
transaction. No prior `approve` is needed. This replaces any existing
allowance for that spender.

For the example above, use the sender's active wallet and a future UTC
`deadline`. Choose the exact deployed contract names and receiver.

```python
token = "currency"
spender = "con_stream_payments"
begins = "2030-01-01 12:00:00"
closes = "2030-01-01 12:01:00"
nonce = await client.get_state(token, "permit_nonces", wallet.public_key) or 0
signature = wallet.sign_permit(
    token_contract=token,
    spender=spender,
    amount="120",
    deadline=deadline,
    nonce=nonce,
    context=f"xian-stream-v1|{receiver}|2|{begins}|{closes}",
)
```

The relayer calls `create_stream_from_permit` on the stream contract with
the five example fields plus `sender=wallet.public_key`, `deadline`, `nonce`
and `signature`. The context uses the exact receiver, canonical decimal
rate and both UTC timestamps. Only the stream contract can redeem the
permit. Changing the schedule invalidates it even if the deposit stays
the same. If funding fails, the token rolls back the allowance and nonce.

## Important Behavior

- accrual is lazy; nothing runs between blocks
- the contract uses block time (`now`) when computing accrued value
- event names are:
  - `StreamCreated`
  - `StreamBalanced`
  - `StreamCloseChanged`
  - `StreamForfeited`
  - `StreamFinalized`
- duplicate schedules from the same sender are separated by a sender nonce in
  the stream id

## Caveats

- `change_close_time(...)` supports shortening or immediate close, not arbitrary
  extension in place
- Before the start, the sender can call `close_balance_finalize(...)` to
  cancel the stream and recover the full escrow.
- After the end, `close_balance_finalize(...)` and the receiver's
  `forfeit_stream(...)` pay any remaining amount due through the original
  close time.

## Related Pages

- [XSC-0003: Streaming Token](/smart-contracts/standards/xsc-0003)
- [XSC-0002 account permits](/smart-contracts/standards/xsc-0002)
