# Error Reference

Start by checking whether the node rejected the submission, committed a
failed call or has yet to confirm the outcome. Use the [RPC transaction
hash](/concepts/transaction-lifecycle#results) to look up a receipt.

## Linter Errors

The contract linter reports structured Rust compiler diagnostics. Semantic
rules use `xian.lint.E###`; parser, IR, and admission-limit failures use
`xian.syntax.*`, `xian.ir.*`, and `xian.limit.*` respectively. These include:

- forbidden syntax
- illegal imports
- invalid decorators
- invalid type annotations
- nested function definitions

See:

- [Valid Code & Restrictions](/smart-contracts/valid-code)
- [Linter](/tools/linter)

## Transaction Validation Errors

A CheckTx rejection leaves the committed nonce and balance unchanged.

| Cause | What to check |
| --- | --- |
| Invalid signature or chain ID | Confirm the network, account policy and active signing keys. |
| Invalid private payment frame | Use a compatible SDK to prepare the [binary record](/concepts/private-xian#transaction-size). Preserve the exact submitted bytes for lookup. |
| Nonce at or below the committed nonce | Look up the original transaction before reserving another nonce. |
| `a transaction with this sender and nonce is already pending` | The node holds another transaction for this nonce. Wait for its receipt; see [Nonces and Ordering](/concepts/transaction-lifecycle#nonces-and-ordering). |
| `chi_supplied` below the minimum | Check [both minimums](/concepts/chi#transaction-minimums) against the full signed size. |
| `chi_supplied` above `max_tx_chi` | Read [the current caps](/api/#current-state-queries). Reduce the budget or split the work if necessary. |
| `insufficient_chi` | The fee payer must cover the entire reservation at the active rate. |

A valid transaction may wait for a later block when the current proposal
has insufficient chi or bytes remaining. A timeout alone leaves submission
uncertain. [Check the receipt](/concepts/transaction-lifecycle#results)
before signing a replacement.

## Runtime Execution Errors

These happen during contract execution:

- failed `assert`, including a native transfer exceeding the balance left
  after the [fee reservation](/concepts/chi#accounting)
- out-of-chi
- runtime exceptions

Local `ContractingClient` full outputs classify failures under `error_class`:

- `contract_assertion`: a contract `assert` failed
- `contract_error`: another contract-level exception escaped
- `chi_exceeded`: execution ran out of chi budget
- `call_limit_exceeded`: the deterministic instruction/call cap was hit

Network receipts expose `status` and `result`. Check the SDK's success
indicator before using the result. A committed failure consumes its nonce,
discards contract writes and events, and incurs the applicable
[fee](/concepts/chi#reservation-and-failure).

## Query/Service Errors

Check node readiness and a [direct state query](/api/#examples) first.
For indexed reads, check [BDS status](/api/bds) and compare its indexed
height with the chain tip. The dashboard, GraphQL and WebSocket services
can fail independently of consensus.
