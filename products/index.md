# Products

Products are applications on top of the chain. The nameservice, the DEX and
the DAO contracts are part of the genesis block. The others are installed on a
running chain. Try them on a [standard localnet](/node/malachite-localnet) with
test funds.

## Available Products

| Product | Owning repo | On-chain contracts | App / service |
|---------|------------|--------------------|----------------|
| [Nameservice](/products/nameservice) | `xian-names` | `con_nameservice`, `con_name_auctions`, `con_name_offers` | names website; also in all three [wallets](/tools/) |
| [Xian DEX](/products/dex) | `xian-dex` | `con_pairs`, `con_dex`, `con_dex_helper`, `con_lp_token` | SnakX web frontend; [`xian-dex-automation`](/tools/xian-dex-automation) companion service |
| [Stable Protocol](/products/stable-protocol) | `xian-stable-protocol` | `con_stable_token`, `con_oracle`, `con_savings`, `con_vaults`, `con_psm` | bootstrap + governance handoff flows |
| [Xian NFT](/products/nft) | `xian-nft` | `con_xsc005`, `con_xsc005_nft` | PixelSnek marketplace |
| [Xian DAO](/products/dao) | `xian-dao` | `con_dao_power`, `con_dao_factory` | DAO website |
| [Solana Bridge](/products/bridge) | `xian-bridge` | a wrapped token per pair | bridge website and worker |

## Installing A Product

Each product repository provides a contract bundle and a bootstrap script. You
can also download the releases from [Xian Hub](/tools/hub). From the workspace
root, validate the selected bundle before deployment.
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

- **[System contracts](/reference/system-contracts)** (`currency`, `governance`,
  `rewards`, …) run the network itself and exist from genesis.
- **Products** have their own apps and are developed in their owning repos. The
  nameservice, the DEX and the DAO contracts are deployed at genesis, so nobody
  else can take their names.
- **[Tools & SDKs](/tools/)** (`xian-cli`, `xian-py`, `xian-js`, wallets, …)
  do not own on-chain state; they operate networks and build against them.
