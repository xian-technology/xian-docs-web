# Multi-Contract dApp

An application can use one contract to record scores and another to enforce
game rules. Only the game should be able to award points. A player calling
the scoreboard directly must fail, even though the same player signs both
transactions.

## Deploy the scoreboard first

Save the Python blocks below in `test_game.py` in the
[contract environment](/getting-started/dev-environment#contract-only-setup).

```python
import pytest
from contracting.local import ContractingClient


def scoreboard():
    scores = Hash(default_value=0)
    game = Variable()

    @export
    def bind():
        assert game.get() is None, "Already bound"
        assert ctx.caller == "con_game", "Game only"
        game.set(ctx.caller)

    @export
    def award(player: str):
        assert ctx.caller == game.get(), "Game only"
        scores[player] += 1

    @export
    def score(player: str):
        return scores[player]
```

## Call the scoreboard from the game

```python
def game():
    import con_scores

    played = Hash(default_value=False)

    @construct
    def seed():
        con_scores.bind()

    @export
    def play():
        assert not played[ctx.caller], "Already played"
        played[ctx.caller] = True
        con_scores.award(player=ctx.caller)
```

## Verify who can award a point

```python
def test_score(tmp_path):
    with ContractingClient(storage_home=tmp_path) as client:
        client.submit(scoreboard, name="con_scores")
        client.submit(game, name="con_game")
        scores = client.get_contract_proxy("con_scores")
        active = client.get_contract_proxy("con_game")
        with pytest.raises(AssertionError, match="Game only"):
            scores.award(player="alice", signer="alice")
        active.play(signer="alice")
        with pytest.raises(AssertionError, match="Already played"):
            active.play(signer="alice")
        assert scores.score(player="alice") == 1
```

Run `uv run --no-sync pytest -q test_game.py`. Inside `award`,
`ctx.caller` is `con_game` and `ctx.signer` is Alice. Checking only the
signer would fail to distinguish these two routes.

This example assumes you control the local deployment names. On a shared
network, verify the deployed game’s identity before granting it authority.
An attacker could register a predictable name first. See
[interface patterns](/smart-contracts/imports/interface-patterns) for
verifying dependencies and [multi-contract testing](/smart-contracts/testing/multi-contract)
for token allowances.
