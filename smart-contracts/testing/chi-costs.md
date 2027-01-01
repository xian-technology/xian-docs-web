# Measuring Chi Costs

Use local metering for regression tests and node simulation for transaction
estimates against the target state and runtime configuration.

## Local Regression Test

```python
from contracting.local import ContractingClient


def counter_contract():
    counter = Variable(default_value=0)

    @export
    def increment() -> int:
        counter.set(counter.get() + 1)
        return counter.get()


def test_cost(tmp_path):
    with ContractingClient(storage_home=tmp_path, metering=True) as client:
        client.submit(counter_contract, name="con_counter")

        output = client.executor.execute(
            sender="sys",
            contract_name="con_counter",
            function_name="increment",
            kwargs={},
            chi=100_000,
        )

        assert output["status_code"] == 0
        assert 0 < output["chi_used"] < 10_000
```

Keep local assertions broad enough to detect regressions without treating one
development-machine measurement as a network fee quote. The local client's
default budget is 100,000 chi, below the default chain cap of 200,000 chi per
transaction.

## Node Estimate

Use the [SDK simulation example](/api/dry-runs#sdk-example) with a funded
sender. Check `status` before using `chi_used`. Compare `estimated_fee` with
the [reservation for the full budget](/api/dry-runs#reading-the-fee-policy).
A `free_metered` network still enforces the transaction limit. The local contract client
and the node SDK have different APIs.

Simulation does not commit state. The SDKs supply the simulated estimate plus a fixed 2-chi margin
(`chi_to_supply` in xian-py, `chiToSupply` in xian-js). Paid receipts include
half of unused supplied chi, rounded down, so an unused 2-chi margin adds one
charged chi. Validator withdrawals get a [larger margin](/concepts/chi#estimate-before-submission).
Balance-reservation rounding can also make measured execution use
slightly less than the smallest sufficient supply. See
[Estimate Before Submission](/concepts/chi#estimate-before-submission). If the
state changes more than that before the transaction is included, the
transaction can run out of chi; it
then fails and rolls back contract effects. An included failure consumes the
nonce and pays the applicable fee. Check the receipt before retrying.

## Cost Drivers

- VM computation and host operations
- storage reads and writes
- submitted transaction bytes
- returned value bytes
- cross-contract calls and native bridges such as native payment verification

Failed and out-of-chi executions roll back application writes and events.

For constants, see [Chi Cost Table](/reference/chi-costs). For the simulation
response and operator limits, see [Estimating Chi](/api/dry-runs).
