# Stable Protocol

The [stable protocol](https://github.com/xian-technology/xian-stable-protocol)
issues a token against collateral held in vaults. It includes a governed
price oracle, a savings vault and a peg-stability module.

::: warning Test funds only
An oracle update can appear recent by block time even when its external
price is stale. Review [oracle limitations](#deployment-readiness) before
testing price-dependent actions.
:::

## Protocol Shape

```mermaid
flowchart TD
  Collateral["Collateral token"] --> Vaults["con_vaults"]
  Vaults --> Stable["con_stable_token"]
  Oracle["con_oracle"] --> Vaults
  Stable --> Savings["con_savings"]
  Stable --> PSM["con_psm"]
  Reserve["Reserve token"] --> PSM
  Vaults --> Treasury["Treasury or savings route"]
  PSM --> Treasury
  Governance["governance"] --> Vaults
  Governance --> Oracle
  Governance --> Savings
  Governance --> PSM
```

## On-Chain Contracts

| Contract | Role |
|----------|------|
| `con_stable_token` | controller-minted fungible stable asset |
| `con_oracle` | governed multi-reporter oracle with freshness and quorum controls |
| `con_savings` | share-based savings vault whose share price rises as routed fees unlock over 7 days |
| `con_vaults` | CDP engine: vault types, borrowing, debt-share accrual, partial liquidation, auctions, and bad-debt handling |
| `con_psm` | peg-stability module that mints and redeems against reserve assets with configurable fees |

Design highlights:

- overcollateralized vaults mint the stable asset; vault debt accrues a
  stability fee through per-type rate accumulators and debt shares
- liquidation supports partial cure, auction cancellation, and owner cure;
  auction settlement records bad debt honestly when collateral cannot cover
  system debt
- a surplus buffer and recapitalization path keep protocol losses explicit
- governance changes are explicit and delayed, executed through Xian's
  `validators` and `governance` contracts after handoff

Collateral and PSM reserve deposits check both balances. The depositor
must spend exactly the requested amount and the protocol must receive it
in full. A fee on either side rolls back the deposit.

For partial liquidation, the required repayment rounds up to the nearest
30-decimal unit. A repayment can leave exactly `min_debt` outstanding if
the vault meets the target collateral ratio.

Recapitalization requires an existing vault type and rejects an unknown ID
before transferring tokens. Governance can also change parameters only for
existing vault types. Both operations accept inactive types.

Use the auction's `min_next_bid` for the first bid and subsequent bids. The
contract rounds the reserve and the required increase up to the next multiple
of `10^-30` when the exact minimum falls between two amounts.

## Installing The Protocol

Run from `xian-stable-protocol`. For standard localnet, set `XIAN_NODE_URL` to
the selected RPC and `XIAN_WALLET_PRIVATE_KEY` to a funded development
seed in your shell. Keep credentials out of source files.

```bash
uv run --project ../xian-cli xian contract bundle validate contract-bundle.json
uv run --group deploy python scripts/bootstrap_protocol.py
```

The default run includes sample collateral and reserve tokens. Use
`--skip-sample-tokens` only with compatible token contracts already deployed.

The vaults require the canonical `time_checkpoints` protocol-1 service and a
matching node keeper. Bootstrap checks service readiness before
deployment; it does not install that platform service. An offline contract test
must supply the real service and explicit keeper/checkpoint transitions.

The bootstrap deploys any missing protocol contracts, enables `con_vaults`
and `con_psm` as stable-token controllers, configures oracle reporters and an
initial price feed, sets fee-routing addresses, seeds a default vault type
when none exists, and starts governance handoff by default. The operator
wallet must match the configured initial governor during bootstrap.

The bootstrap validates the complete bundle before connecting and retains the
verified sources for deployment. `--bundle` selects its source paths and
deployment order. Product configuration supplies constructor arguments and
target names. The five protocol contracts and any sample tokens must use
distinct names. Their names must also differ from the chain's governance and
membership contracts and from collateral or reserve tokens supplied with
`--skip-sample-tokens`. Each deployment and configuration write supplies its simulated
chi plus the SDK margin; `XIAN_STABLE_DEPLOY_CHI` and `XIAN_STABLE_TX_CHI` set
explicit budgets only for profiles without readonly simulation. Sample collateral
and reserve tokens reuse the validated stable-token source. The deploy dependency
group includes the shared CLI validator and Python SDK.

PSM minting requires the reserve balance to increase by the quoted `reserve_in`.
Vault creation and collateral deposits likewise require the exact requested
collateral to arrive before crediting the position. Fee-on-transfer and no-op
incoming assets revert atomically; quotes and collateral accounting remain
based on exact amounts.

Reserve payouts and collateral releases require the exact balance decrease
at the contract and the exact increase at the recipient. Closing a repaid
vault with no collateral skips the token transfer.

Stable token and savings share recipients must use lowercase hexadecimal
public keys without surrounding whitespace or exact named accounts.

Savings deposits and redemptions use the vault’s virtual share and asset
offsets. The contract rounds down once at 30 decimal places. When the vault
has no shares or assets, the first deposit mints one share per asset, even
for the smallest unit. A deposit that would mint zero shares reverts.

New savings income unlocks linearly over 7 days. Shares are priced on
unlocked assets only: `total_assets()` returns them, `locked_assets()` the
rest. The share price therefore rises smoothly, and a deposit placed just
before a fee payment earns only the part released while it stays. Income
that arrives during an unlock joins the locked remainder; the new unlock time
is the amount-weighted mean of the time left and a full period. `con_vaults`
calls `record_income()` when it pays fees or sweeps surplus into savings.
Income sent another way counts as locked and starts unlocking at the next
deposit, withdrawal or `record_income()` call, which anyone may make. While no
shares exist, everything the vault holds is locked again for the next savers.
For yield displays, `locked_assets()` is income still to come, not part of
the current share price.

### Financial Clock Views

New debt and fee changes use immutable successor anchors from
`time_checkpoints`. New principal is owed immediately, including while its
anchor is pending; the pending state delays fee accrual rather than cancelling
the debt. Read `get_vault` and `get_vault_type` for the resolved debt, rate and
effective `stability_fee_bps`. A pending fee change remains visible through
`pending_stability_fee_bps` and `pending_fee_height`; raw stored values can lag
the getter's resolved projection after the anchor is ready.

Auction opening, restart and near-end extensions also wait for successor
anchors. `get_auction` can return `None` for `auction_opened_at` or
`auction_end_time` while that work is pending. Preserve those nulls and disable
settlement until an end time is available. Once ready, the getter resolves the
recorded anchor without an extra activation transaction. Do not substitute local
time or the request block timestamp.

Use direct contract/RPC views for these clocks. BDS indexing height or zero lag
does not attest to keeper state; see [BDS Consistency](/api/bds#consistency) and
[Financial Timer Anchors](/concepts/time-and-blocks#financial-timer-anchors).

### Required Wiring

The protocol is not correctly wired unless fee destinations are configured:

```python
con_stable_token.set_controller(account='con_vaults', enabled=True)
con_stable_token.set_controller(account='con_psm',    enabled=True)

con_vaults.set_savings_contract(target_contract='con_savings')
con_vaults.set_treasury_address(address='treasury')
con_psm.set_treasury_address(address='treasury')
```

An empty treasury string selects the governor as the fallback fee recipient.
Set the intended treasury explicitly before production use. Whitespace alone
is invalid for treasury, governor and oracle reporter accounts.

### Governance Handoff

Bootstrap *starts* the transfer to the chain `governance` contract.
Acceptance happens through ordinary governance proposals that call
`accept_governance()` on each protocol contract. If handoff was skipped for
local testing (`--no-start-governance-handoff`), start it later by re-running
the bootstrap script. A handoff already pending to the configured governance
contract stays in place when bootstrap is run again.

When `governance` accepts `con_oracle`, the former governor may no longer
report prices and its last price stops counting. With the default bootstrap it
is the only reporter, so there is no price until governance names reporters:
nobody can open a vault, borrow, take collateral out of a vault with debt or
liquidate. Repaying and closing a vault keep working. To avoid the gap, do this
in order:

1. Run the bootstrap with `--no-start-governance-handoff`, with at least three
   independent accounts in `XIAN_STABLE_ORACLE_REPORTERS` and with
   `XIAN_STABLE_MIN_REPORTERS_REQUIRED=2`.
2. Let each of them report with `con_oracle.submit_price(...)`, and check the
   fresh prices with `con_oracle.get_reports(asset)`.
3. Run the bootstrap again with the same variables and without the option, which
   starts the handoff.
4. Let governance accept `con_oracle`, and check that `price_info(asset)` still
   returns a price.

## Deployment Readiness

This is a deployable reference implementation. Production use requires an
oracle design that establishes external price freshness, defines source and
clock trust, and bounds financial exposure. Validate authorization and
settlement behavior across arbitrary delays before using it with material value.

Consensus-time freshness checks alone do not establish external price freshness
across an idle gap. Successor anchors for debt and auctions do not provide that
oracle guarantee. Before using the protocol with material value, review oracle
governance, collateral parameters, liquidation/auction behavior, fee routing,
controller permissions, emergency actions, monitoring, and governance handoff.

## Related Pages

- [Products overview](/products/)
- [Protocol Governance & State Patches](/node/protocol-governance)
