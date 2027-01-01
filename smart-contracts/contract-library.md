# Contract Library

[`xian-contracts`](https://github.com/xian-technology/xian-contracts) collects
contracts you can reuse. Each package has its source, tests, a README and a
hash-pinned `contract-bundle.json`.

| Status | Meaning |
| --- | --- |
| curated | maintained as a finished contract |
| candidate | complete and tested; review it for your use first |
| experimental | an example to learn from or build on |

## Packages

| Package | Status | What it does |
| --- | --- | --- |
| `staking` | curated | [staking pools](/smart-contracts/staking) with a fixed yearly rate and lock |
| `xsc001` | curated | checks whether a contract has the [XSC-0001](/smart-contracts/standards/xsc-0001) interface |
| `stream-payments` | candidate | pays a deposit out over time, with claims, early stop and refund |
| `reflection-token` | candidate | charges a fee on transfers and shares it among holders |
| `scheduled-actions` | candidate | stores a call that anyone can run once it is due |
| `profile-registry` | candidate | user names, profile fields and channels |
| `lottery-entropy` | experimental | two parties commit to and reveal seeds for a fair draw |
| `lottery` | experimental | free entry, with the full prize debited from the creator and credited to escrow |
| `weighted-lottery` | experimental | paid tickets, more tickets give a better chance |
| `turn-based-games` | experimental | match, turns and result for two players |

## Good to Know

- **`stream-payments`** checks for a nonblank receiver before taking the
  full deposit. The sender
  can shorten a stream and the receiver can give up the rest. A stream can also
  start from a [permit](/smart-contracts/standards/xsc-0002).
- **`reflection-token`** charges its fee only when one side is marked as a fee
  target. Mark the DEX pool and exclude it from rewards before you add liquidity.
  Holders have to trust the operator, who controls both lists.
- **`scheduled-actions`** runs nothing by itself. Somebody has to send the
  transaction, and only contracts on the operator's list can be called.
- **`lottery`** and **`weighted-lottery`** accept up to 64 participants per round
  and need `lottery-entropy`. Enter a nonblank beacon account before
  funding the prize. Prize funding and ticket purchases require the
  payer and escrow balances to change by the exact amount. If a seed is not
  revealed in time, the creator gets the prize back, or the buyers their money.

## Use a Package

```bash
git clone https://github.com/xian-technology/xian-contracts.git
cd xian-contracts
uv sync --group dev
uv run python scripts/validate_contracts.py
uv run pytest contracts/stream-payments
```

The tests of some packages need sibling checkouts, listed in the
repository's README. Then [deploy the source](/getting-started/deploying) under a
`con_` name of your own. [Xian Hub](/tools/hub) offers the packages for download
and opens a contract in the [Playground](/tools/playground).

Reference sources for the [contract standards](/smart-contracts/standards/) are
in [`xian-xips`](https://github.com/xian-technology/xian-xips).
