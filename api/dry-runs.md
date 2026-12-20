# Estimating Chi

Use `simulate_tx` to estimate an ordinary contract call before signing.
The node runs the call with the Rust VM against a committed snapshot and
discards the writes. Anyone with access to the RPC can see the arguments.
Keep [private payment records](/concepts/private-xian) on the device and
choose their [budget locally](/reference/chi-costs#native-private-payments).

## Query Path

Low-level path:

```text
/simulate_tx/<hex_encoded_payload>
```

Dashboard form:

```text
GET /api/abci_query/simulate_tx/<hex_encoded_payload>
```

For ordinary calls without an explicit budget, the Python and JavaScript
SDKs simulate using the intended nonce and add a two-chi margin to a
successful estimate, subject to the transaction cap. A failed simulation
stops automatic submission.

Pass `chi` in Python or `chiSupplied` in JavaScript for native private pool
calls. The JavaScript client rejects simulation of these records. In Python,
an explicit limit prevents the automatic estimate from sending the record
to the node before broadcast.

```mermaid
flowchart TD
  SDK["SDK or caller builds JSON payload"]
  Encode["Hex-encode simulate_tx payload"]
  Query["Node abci_query"]
  Worker["Committed snapshot and matching state fork (worker thread)"]
  Runtime["Metered Rust execution; estimate-sized fee reservation when affordable"]
  Drop["Drop simulated writes"]
  Result["Return status, chi_used, result, and write preview"]

  SDK --> Encode
  Encode --> Query
  Query --> Worker
  Worker --> Runtime
  Runtime --> Drop
  Drop --> Result
```

## Payload Shape

The simulator sorts dictionary keys recursively before execution, matching
the signed transaction. For contract calls it estimates the signature size
using the sender's registration and the active account policy.

The payload is JSON, encoded to hex. An optional `nonce` (the nonce the
transaction will be signed with) sizes the estimated envelope exactly; without
it the simulator uses the sender's next committed nonce, which can differ when
the sender has transactions waiting in the mempool:

```json
{
  "sender": "sender_public_key",
  "contract": "currency",
  "function": "transfer",
  "kwargs": {
    "amount": 100,
    "to": "recipient_public_key"
  }
}
```

## Response Shape

A transfer response includes the payload, execution status, events, write
preview, estimated chi and return value. This abbreviated example shows
the result fields for a failed assertion. The cost depends on the arguments
and state.

```json
{
  "status": 1,
  "events": [],
  "chi_used": 339,
  "result": "AssertionError('Not enough coins to send.')"
}
```

Key fields:

- `status`: `0` for success, `1` for failure
- `chi_used` estimates the supply needed for execution, including the
  [transaction minimums](/concepts/chi#transaction-minimums) for the sender's
  signed envelope. Extra budget added by a wallet can incur an unused-chi charge.
- `state`: preview of writes during simulation. Discard the preview on failure
- `events`: simulated contract events
- `result` contains the return value or a failure description. The raw ABCI response uses `{"__fixed__":"1.25"}` for a decimal and `{"__big_int__":"9007199254740993"}` for a wide integer, `{"__delta__":[1,0]}` for a timedelta and `{"__bytearray__":"00ff"}` for a bytearray, including inside write previews and nested objects. Tuples become arrays. Persistable sets retain their `__set__` or `__frozenset__` envelope. If a returned dictionary has a non-string key at any nesting depth, V2 reports a failed call and discards its writes and events.

The Python and JavaScript SDKs decode the raw envelope according to their result types. MCP presents decimals as strings. See [Numeric wire values](/smart-contracts/numbers#transactions-and-sdks).

When the node refuses or aborts a dry run, you get the same envelope with
`status = 1`. Typical operator-controlled failure cases are:

- simulation disabled on this node
- simulation capacity exceeded on this node
- simulation timed out on this node
- simulation chi budget exceeded during readonly execution (the budget is the
  chain's `max_tx_chi`, lowered by the node's `simulation_max_chi` when set)

## SDK Example

Use the [localnet environment variables](/getting-started/deploying#connect-to-localnet)
and a funded standard account. This example generates a recipient for the
simulation only. No tokens move.

```python
import os
from pathlib import Path
from xian_py import Wallet, Xian

sender = Wallet(private_key=Path(os.environ["XIAN_KEY_FILE"]).read_text().strip())
with Xian(os.environ["XIAN_NODE_URL"], wallet=sender) as client:
    result = client.simulate(
        contract="currency",
        function="transfer",
        kwargs={"amount": 100, "to": Wallet().public_key},
    )
    if result["status"] != 0:
        raise RuntimeError(result["result"])
    print(result["chi_used"], result["state"], result["events"])
```

## Important Caveats

- dry runs do not commit writes
- dry runs are estimates against the node's current state view, not a predicted
  later state
- simulation does not authenticate the supplied sender or prove that a nonce
  or signature will pass transaction admission
- the estimate reserves its own chi from the sender's balance, as the
  transaction supplying it will, only when the sender can pay it; for a sender
  who cannot, nothing is reserved and the estimate cannot establish
  affordability or a balance-dependent result (the transaction itself would
  fail its reservation)
- state can change between simulation and real submission
- preparation captures the latest committed height H, timestamp and state;
  it does not guess H+1 or use wall-clock time
- all estimation rounds read the same committed snapshot and pending-state
  fork, even when another block commits while the worker runs
- preparation briefly uses the state-transition lock; execution releases it
  so CheckTx, FinalizeBlock and Commit can proceed
- a storage map resize can invalidate a prepared snapshot; retry the query
  with a fresh snapshot instead of treating that result as a contract failure
- block metadata is supplied by the simulator; values derived from time,
  height, or randomness are not a prediction of the eventual transaction block
- `simulate_tx` is free compute, so operators should not expose it as an
  unrestricted public validator RPC endpoint
- if you expose dry runs to users, front them with gateway-level protections
  such as rate limiting, request timeouts, concurrency caps, and preferably a
  dedicated BDS-backed or API tier

## Operator Controls

Readonly simulation is node-local and configurable as top-level keys in
`config/xian.toml`:

```toml
simulation_enabled = true
simulation_max_concurrency = 2
simulation_timeout_ms = 3000
# simulation_max_chi = 50000  # optional; unset by default
```

What these keys do:

- `simulation_enabled`: turn the `simulate_tx` query path on or off
- `simulation_max_concurrency`: maximum prepared or running dry runs accepted
  by this node, also bounded by the storage reader capacity; abandoned
  preparations and finished workers release their slots
- `simulation_timeout_ms`: how long a dry run query waits for its answer (the
  run itself is bounded by its chi budget and keeps its concurrency slot until
  it finishes)
- `simulation_max_chi`: optional operator cap on the readonly chi budget

By default the node simulates with `max_tx_chi`, the chain's
per-transaction cap from the genesis fee policy (200,000 chi by default).
When `simulation_max_chi` is set, the budget is
`min(simulation_max_chi, max_tx_chi)`, so the setting can only lower it; a dry
run never reports success for more chi than a submitted transaction may
supply. A governed change to the fee policy applies to
simulation once it is committed. See
[Chain Chi Caps](/concepts/chi#chain-chi-caps).

See [Runtime Features](/node/runtime-features) for the operator-facing runtime
reference and [Node Profiles](/node/profiles) for localnet genesis
settings and host roles.
