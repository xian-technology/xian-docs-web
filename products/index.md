# Products

Inspect and download the contract releases in [Xian Hub](/tools/hub).
Install these applications on an existing chain. Each product repository
provides a contract bundle and a bootstrap script. Start with a
[standard localnet](/node/malachite-localnet) and test funds.

## Available Products

| Product | Owning repo | On-chain contracts | App / service |
|---------|------------|--------------------|----------------|
| [Xian DEX](/products/dex) | `xian-dex` | `con_pairs`, `con_dex`, `con_dex_helper`, `con_lp_token` | SnakX web frontend; [`xian-dex-automation`](/tools/xian-dex-automation) companion service |
| [Stable Protocol](/products/stable-protocol) | `xian-stable-protocol` | `con_stable_token`, `con_oracle`, `con_savings`, `con_vaults`, `con_psm` | bootstrap + governance handoff flows |
| [Xian NFT](/products/nft) | `xian-nft` | `con_xsc005`, `con_xsc005_nft` | PixelSnek marketplace |
| [Xian DAO](/products/dao) | `xian-dao` | `con_dao_power`, `con_dao_factory` | DAO website |

## Installing A Product

From the workspace root, validate the selected bundle before deployment.
For example, to check the DEX sources and deployment order, run

```bash
uv run --project xian-cli --no-sync xian contract bundle validate xian-dex/contract-bundle.json
```

Look for `"ok": true`. This check is offline. Then follow the
[local DEX bootstrap](/node/local-dex-bootstrap), [NFT installation](./nft#installing-the-nft-product),
[stable protocol installation](./stable-protocol#installing-the-protocol)
or [DAO installation](./dao#installing-the-contracts)
for the required accounts and configuration.

```mermaid
flowchart TD
  Repo["Owning product repo"]
  Bundle["Contract bundle"]
  Bootstrap["Bootstrap script"]
  App["App or service"]
  Network["Existing Xian network"]

  Repo --> Bundle
  Repo --> Bootstrap
  Repo --> App
  Bundle --> Bootstrap
  Bootstrap --> Network
  App --> Network
```

## Products vs. Tools vs. System Contracts

- **System contracts** (`currency`, `governance`, `rewards`, …) are part of
  canonical network state, defined in `xian-configs`, and exist from genesis.
- **Products** are optional on-chain surfaces with their own apps, developed in
  their owning repos and usually installed post-genesis. The nameservice, the DEX
  and the DAO contracts are deployed at genesis, so nobody else can take their names.
- **[Tools & SDKs](/tools/)** (`xian-cli`, `xian-py`, `xian-js`, wallets, …)
  do not own on-chain state; they operate networks and build against them.
