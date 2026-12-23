# NFT Client

`xian-tech-nft` mints pixel art from image files into
[XSC-0005](/smart-contracts/standards/xsc-0005) collections, from the command
line or from Python. It suits artists who work with files or scripts, and
programs that generate art.

The client does the whole mint. It reads the picture, signs the transaction with
the artist's key and sends it to a Xian node. It needs no server and no browser
wallet. The artist is recorded as the creator, and the piece appears on
[PixelSnek](/products/nft) by itself.

To approve each mint in a browser wallet instead, use the Create page of
PixelSnek.

## Install

The client needs Python 3.14.

```bash
uv tool install xian-tech-nft   # the xian-nft-mint command
uv add xian-tech-nft            # the Python package, in your own project
```

## Mint From The Command Line

Check the picture first. This needs no key and sends nothing.

```bash
xian-nft-mint snek.png --name "Tiny Snek" --dry-run
```

Set the node and your account, then mint. The command sends the mint at once.

```bash
export XIAN_NODE_URL=http://127.0.0.1:26657
export XIAN_WALLET_PRIVATE_KEY=...
xian-nft-mint snek.png --name "Tiny Snek" --attribute Background=Blue --royalty 5
```

| Option | Meaning |
| --- | --- |
| `--name` | Name of the piece, up to 128 characters. Required. |
| `--description` | Text about the piece, up to 512 characters. |
| `--attribute NAME=VALUE` | A trait such as `Background=Blue`. Can be repeated. |
| `--royalty` | Your share of later sales in percent, with up to two decimals. The default is 0. |
| `--token-id` | ID of the token. Made from the name if left out. |
| `--collection` | Contract of the collection. The default is `con_xsc005_nft`. |
| `--frame-delay` | One delay in milliseconds for all frames of an animation. |
| `--node-url` | Node to use. The default is `XIAN_NODE_URL`, or `http://127.0.0.1:26657`. |
| `--chain-id` | Chain to sign for. The default is `XIAN_CHAIN_ID`, or the chain of the node. |
| `--dry-run` | Only read the image. |

The command exits with 0 after a confirmed mint. Any other code means that the
mint failed or could not be confirmed.

### Your Account

The key comes from the environment, never from the command line, where other
programs could read it. Set one of these:

| Account | Variables |
| --- | --- |
| Private key | `XIAN_WALLET_PRIVATE_KEY` |
| Encrypted active backup | `XIAN_ACTIVE_BACKUP_FILE` and `XIAN_BACKUP_PASSWORD` |

The key stays on your computer. Only the signed transaction is sent. The client
mints without asking again, so use an account that holds only what you need for
minting.

## Mint From Python

```python
import os

from xian_nft import PixelArt, mint
from xian_py import Wallet, Xian

wallet = Wallet(private_key=os.environ["XIAN_WALLET_PRIVATE_KEY"])
with Xian("http://127.0.0.1:26657", wallet=wallet) as client:
    minted = mint(
        client,
        PixelArt.from_image("snek.png"),
        name="Tiny Snek",
        attributes={"Background": "Blue"},
        royalty_bps=500,
    )
print(minted.token_id, minted.tx_hash, minted.chi_used)
```

`royalty_bps` is in hundredths of a percent, so 500 is 5%. `mint` also takes
`collection`, `token_id` and `description`. It waits for the block and raises an
error if the mint failed.

`PixelArt.from_image` takes a path or a Pillow image, for art made by a program.
It raises `ValueError` for a picture that cannot be stored.

## Which Images Work

- PNG, GIF and lossless WebP files with at most 64 colors. Photos have far more.
- Up to 512 pixels per side, and 100,000 pixels in all frames together.
- Animations with up to 64 frames. An NFT has one delay for all frames. If the
  frames of a file differ, choose one with `--frame-delay`.

The client stores the exact picture or says why it cannot. An enlarged export,
such as 16x16 art saved at 512x512, is stored at its real size. It looks the
same on the site and costs far less.

Upload SVG, sound, video and photos on the Create page of PixelSnek.

## Collections And Costs

You can mint into a collection you operate, or into one that is open to every
artist. The page of a collection on PixelSnek shows who can mint. An operator
opens a collection there or by setting `open_minting` to `True`. The client
needs the current version of the collection contract, which has attributes and
open minting.

A 16x16 piece costs about 950 chi, and larger art costs more. A mint the
collection refuses is not sent and costs nothing.

A mint is permanent. The artwork, name, description, attributes and royalty
cannot be changed afterwards.

## When A Mint Is Refused

| Message | What to do |
| --- | --- |
| `Only the operator can mint in this collection.` | Choose an open collection, or ask its operator to open it. |
| `Token already exists.` | Choose another ID with `--token-id`. |
| `The artwork has … colors.` | Reduce the colors in your drawing program. |
| `The frames are shown for … ms.` | Choose one delay with `--frame-delay`. |
| `No key to sign with.` | Set one of the accounts above. |

If the connection breaks during a mint, look the token up before you try again.
The first mint may have gone through.

## For AI Agents

The [Xian NFT skill](https://github.com/xian-technology/xian-ai-skills/tree/main/xian-nft-skill)
teaches an agent to check a picture, get your approval, mint it, and list or buy
pieces.

## Related Pages

- [Xian NFT](/products/nft)
- [XSC-0005: Non-Fungible Token](/smart-contracts/standards/xsc-0005)
- [xian-py](/tools/xian-py)
