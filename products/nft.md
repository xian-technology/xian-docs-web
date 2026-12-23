# Xian NFT

The [NFT repository](https://github.com/xian-technology/xian-nft) provides
an XSC-0005 checker, a reference collection and the PixelSnek marketplace.
Use its [release manifest](https://github.com/xian-technology/xian-nft/blob/main/contract-bundle.json)
as the source for both contracts. The checker can be installed independently.
Deploy the checker and collection before testing marketplace discovery.

```mermaid
flowchart TD
  Source["Contract sources"] --> Bundle["contract-bundle.json"]
  Bundle --> Bootstrap["scripts/bootstrap_nft.py"]
  Bundle --> CLI["xian-cli bundle validation"]
  Bootstrap --> Chain["Running Xian network"]
  App["PixelSnek marketplace"] -->|reads through SDK + indexer| Chain
  App -->|writes through wallet provider| Wallet["Browser wallet"]
  Wallet --> Chain
```

## On-Chain Contracts

| Contract | Role |
|----------|------|
| `con_xsc005` | XSC-0005 interface checker exposed through `is_XSC005` |
| `con_xsc005_nft` | reference collection and marketplace contract: minting, listing, buying, royalties, approvals, likes, ownership proofs, attributes, large files, and PixelGrid support |

The reference collection implements the full
[XSC-0005 standard](/smart-contracts/standards/xsc-0005), including the
PixelGrid extension for fully on-chain pixel art with palettes and animation
frames. Its marketplace settles in the chain's `currency` contract only. A
purchase names the price the buyer saw and fails if it has changed.

An artwork, its colors, and its attributes are stored in one transaction. A
16x16 drawing costs about 950 chi. The chain charges at least 1 chi per 8 bytes
of transaction, so large files cost more: about 12,600 chi for 100,000
characters. Attributes and artwork cannot be changed after the mint.

Only the operator of a collection can mint into it, until the operator opens it
to everyone. Artists who mint into an open collection sign with their own wallet
and are recorded as the creator.

Collection ownership, token recipients, approvals, and royalty recipients use
lowercase hexadecimal public keys or exact named accounts. Public keys with
uppercase letters or surrounding whitespace are rejected before ownership
or authority changes. A royalty recipient must be a valid nonempty account
whenever royalties are enabled.

## PixelSnek Marketplace

The marketplace (Vite + React + TypeScript + Tailwind + daisyUI) covers the
full XSC-0005 surface:

- home page with art for sale, collections, and live activity
- market with every piece the visitor can buy across collections, with search
  by name or attribute, filters, and sorting that can be shared as a link
- collection browsing, registration of any XSC-0005 collection by contract
  address, and auto-discovery of new collections via indexer events
- token pages that offer what fits the visitor: buy and like for visitors, and
  list, change price, cancel, transfer, burn, and prove-ownership for the owner.
  Listings and purchase confirmations show the full on-chain price in native
  XIAN (`currency`)
- a create page where artists draw pixel art with palettes and animation
  frames, or upload a file, add attributes, and connect a wallet only to mint.
  Minting works in any collection you operate and in open collections
- per-token and collection-wide approval management
- profiles, global activity feed, and operator tools for collection metadata
  and for opening a collection to every artist

Image content can contain a UTF-8 HTTP(S) or IPFS URL; the marketplace resolves
that URL as an image source. Embedded image bytes and SVG content remain supported.

Files up to about 70 KB take one transaction, larger ones up to about 700 KB one
per part. If an upload stops, select the same collection, enter the same token
ID, and upload the original file again. PixelSnek checks which parts are on the
chain and sends only the missing ones.

```bash
cd xian-nft
npm install
npm run dev   # http://localhost:5180
```

The app reads through `@xian-tech/client` plus the node's indexer endpoints
and writes through the injected browser wallet provider. When the configured
node does not answer, or answers without its event index (BDS), the app says
which of the two it is and keeps working as far as it can. Collection discovery, token grids, profiles,
and activity need indexed events; direct token reads use contract state. The
marketplace combines indexed event identifiers with the remaining event data
and displays contract timestamps consistently across browser timezones.

For a browser preview on another device, set `XIAN_NFT_PREVIEW_RPC_URL` to the
RPC URL reachable by the Vite server. This lets the preview read NFT data
through its own origin. Set the variable before starting `npm run dev`, or
set it for both `npm run build` and `npm run preview` to test a built copy.
Connect a browser wallet on the same chain to buy, list, or mint. If a token
detail page cannot reach the node, select **Retry**.

Collection verification uses the native VM's read-only dynamic `ForeignHash`
support. Deploy the standard `con_xsc005` checker as well as a collection, and
use an indexed node for automatic discovery, profiles, and activity.

## Minting From Files And Scripts

Artists can mint without the site. The `client` package in the NFT repository
reads a PNG, GIF, or WebP file with at most 64 colors and mints it as pixel art,
signed with the artist's own account. The piece then appears on PixelSnek by
itself. It works in collections the artist operates and in open collections.

```bash
cd xian-nft
uv tool install ./client
export XIAN_WALLET_PRIVATE_KEY=...
export XIAN_NODE_URL=http://127.0.0.1:26657
xian-nft-mint snek.png --name "Tiny Snek" --attribute Background=Blue --royalty 5
```

```python
from xian_nft import PixelArt, mint
from xian_py import Wallet, Xian

with Xian("http://127.0.0.1:26657", wallet=Wallet(private_key)) as client:
    mint(client, PixelArt.from_image("snek.png"), name="Tiny Snek")
```

The client stores the exact picture. An enlarged export is stored at its real
size, which looks the same and costs less. The
[client guide](https://github.com/xian-technology/xian-nft/blob/main/client/README.md)
lists the limits and options.

## Installing The NFT Product

Run from `xian-nft`. For standard localnet, set `XIAN_NODE_URL` to
the selected RPC and `XIAN_WALLET_PRIVATE_KEY` to a funded development
seed in your shell. Keep credentials out of source files.

```bash
uv run --project ../xian-cli xian contract bundle validate contract-bundle.json
uv run --group deploy python scripts/bootstrap_nft.py --dry-run
uv run --group deploy python scripts/bootstrap_nft.py
```

The bootstrap validates the entire bundle before connecting to the node and
uses the verified source snapshot for deployment. `--bundle` selects a bundle;
its entries determine source paths, deployment order, and names. Deployments
use simulated chi plus the SDK margin by default; the bundle's `default_chi`
values describe budgets rather than setting the submitted limit.
`--checker-contract`, `--collection-contract`, `--checker-chi`, and
`--collection-chi` are explicit overrides. The checker and collection must have
distinct deployment names when deploying both. `--dry-run` validates and prints
the plan without broadcasting. The deploy dependency group includes the shared
CLI validator and Python SDK.

## Related Pages

- [Products overview](/products/)
- [XSC-0005: Non-Fungible Token](/smart-contracts/standards/xsc-0005)
