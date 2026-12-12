# Building a Dice Game

This example demonstrates deterministic randomness, state, and events. It does
not handle money.

Contract randomness is derived from public execution context. Anyone can
reproduce it, so do not use this pattern for a value-bearing or adversarial
lottery.

Save the following contract as `dice.py`.

```python
plays = Hash(default_value=0)
wins = Hash(default_value=0)

RollEvent = LogEvent(
    "Roll",
    {
        "player": indexed(str),
        "guess": int,
        "roll": int,
        "won": bool,
    },
)

@export
def play(guess: int):
    assert 1 <= guess <= 6, "Guess must be between 1 and 6"

    random.seed()
    roll = random.randint(1, 6)
    won = roll == guess

    plays[ctx.caller] += 1
    if won:
        wins[ctx.caller] += 1

    RollEvent({
        "player": ctx.caller,
        "guess": guess,
        "roll": roll,
        "won": won,
    })
    return {"roll": roll, "won": won}

@export
def stats(player: str):
    return {"plays": plays[player], "wins": wins[player]}
```

## Test the result

Save `test_dice.py` beside `dice.py` and run `uv run --no-sync pytest -q test_dice.py`
in the [contract environment](/getting-started/dev-environment#contract-only-setup).

```python
from pathlib import Path

import pytest
from contracting.local import ContractingClient


def test_roll(tmp_path):
    source = Path(__file__).with_name("dice.py").read_text()
    with ContractingClient(storage_home=tmp_path) as client:
        client.submit(source, name="con_dice")
        game = client.get_contract_proxy("con_dice")
        with pytest.raises(AssertionError, match="Guess"):
            game.play(guess=7)
        output = game.play(guess=3, return_full_output=True)
        assert output["status_code"] == 0
        result = output["result"]
        assert 1 <= result["roll"] <= 6
        assert result["won"] == (result["roll"] == 3)
        assert output["events"][0]["data"]["roll"] == result["roll"]
        assert game.stats(player="sys") == {"plays": 1, "wins": int(result["won"])}
```

If an application needs unpredictable outcomes, use a
reviewed oracle or commit-reveal design with an explicit threat model.

## Related Pages

- [Random](/smart-contracts/stdlib/random)
- [Events](/smart-contracts/events)
- [Unit Testing](/smart-contracts/testing/unit-testing)
