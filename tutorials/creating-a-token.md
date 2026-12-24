# Creating a Fungible Token

This example implements the required XSC-0001 functions, separate balances and
allowances, display metadata, and transfer/approval events.

Save the first two Python blocks in `test_token.py` in your
[contract environment](/getting-started/dev-environment#contract-only-setup).

## Contract

```python
TOKEN_CODE = '''
balances = Hash(default_value=0)
approvals = Hash(default_value=0)
metadata = Hash()

TransferEvent = LogEvent("Transfer", {
    "from": indexed(str),
    "to": indexed(str),
    "amount": (int, decimal),
})

ApproveEvent = LogEvent("Approve", {
    "from": indexed(str),
    "to": indexed(str),
    "amount": (int, decimal),
})

@construct
def seed(name: str = "Example Token", symbol: str = "EXT"):
    balances[ctx.caller] = 1_000_000
    metadata["token_name"] = name
    metadata["token_symbol"] = symbol
    metadata["token_logo_url"] = ""
    metadata["token_logo_svg"] = ""
    metadata["token_website"] = ""
    metadata["total_supply"] = 1_000_000
    metadata["operator"] = ctx.caller

@export
def change_metadata(key: str, value: Any):
    assert ctx.caller == metadata["operator"], "Only operator"
    assert key in [
        "token_name",
        "token_symbol",
        "token_logo_url",
        "token_logo_svg",
        "token_website",
    ], "Metadata key is not editable"
    metadata[key] = value

@export
def transfer(amount: decimal, to: str):
    assert amount > 0, "Amount must be positive"
    assert to != "", "Recipient is required"
    assert balances[ctx.caller] >= amount, "Insufficient balance"
    balances[ctx.caller] -= amount
    balances[to] += amount
    TransferEvent({"from": ctx.caller, "to": to, "amount": amount})

@export
def approve(amount: decimal, to: str):
    assert amount >= 0, "Amount must be non-negative"
    assert to != "", "Spender is required"
    approvals[ctx.caller, to] = amount
    ApproveEvent({"from": ctx.caller, "to": to, "amount": amount})

@export
def transfer_from(amount: decimal, to: str, main_account: str):
    assert amount > 0, "Amount must be positive"
    assert to != "", "Recipient is required"
    assert main_account != "", "Owner is required"
    assert approvals[main_account, ctx.caller] >= amount, "Insufficient allowance"
    assert balances[main_account] >= amount, "Insufficient balance"
    approvals[main_account, ctx.caller] -= amount
    balances[main_account] -= amount
    balances[to] += amount
    TransferEvent({"from": main_account, "to": to, "amount": amount})

@export
def balance_of(address: str) -> decimal:
    return balances[address]
'''
```

`approve` overwrites the existing allowance. `transfer_from` spends the
allowance stored at `approvals[owner, spender]`.

## Test Locally

```python
from contracting.local import ContractingClient

import pytest


def test_allowance(tmp_path):
    with ContractingClient(storage_home=tmp_path) as client:
        client.submit(TOKEN_CODE, name="con_example_token")
        token = client.get_contract_proxy("con_example_token")
        token.approve(amount=100, to="alice")
        token.transfer_from(amount=60, to="bob", main_account="sys", signer="alice")
        with pytest.raises(AssertionError, match="Insufficient allowance"):
            token.transfer_from(amount=41, to="bob", main_account="sys", signer="alice")
        assert token.balance_of(address="bob") == 60
        assert token.balance_of(address="sys") == 999_940
        assert client.get_var("con_example_token", "approvals", arguments=["sys", "alice"]) == 40
```

Run `uv run --no-sync pytest -q test_token.py`. Alice can spend 60 of the
100 approved units. The second call exceeds her remaining allowance by one
and leaves both balances and the allowance intact.

## Deploy Source

Follow the [deployment guide](/getting-started/deploying) with
`name = "con_example_token"` and `TOKEN_CODE` as the source. Pass
`args={"name": "Example Token", "symbol": "EXT"}` to `deploy_contract`
to set the constructor arguments. Verify the sender’s balance and inspect
`metadata` using the keys `token_name` and `token_symbol`.

## Reflection Tokens

The [reflection-token package](https://github.com/xian-technology/xian-contracts/tree/main/contracts/reflection-token)
provides a candidate fee-on-transfer implementation. Transfers involving a
configured fee target burn 2% and distribute 3% to reward-eligible holders.
Exclude DEX pool addresses from rewards and use the DEX supporting-fee swap path.
Before trading starts, have the DEX owner register the token with
`con_dex.set_fee_on_transfer_token(token, True)`. Without it, buyers cannot sell
the token on SnakX.

Keep a reward-eligible balance when depositing initial liquidity. A transfer
with a nonzero reflection fee fails if it would leave no eligible balance. The
failed call preserves balances, supply, and allowances. Including an excluded
holder preserves all balances.

Read balances with `balance_of`: it includes rewards that the `balances` hash
receives with the holder's next transfer. Rewards earn further rewards once they
are credited there. Exclude a team wallet that holds much of the supply, or it
receives most of the rewards. Check the package README and tests before
integrating this extension.
