# Xian Hub

Use [Xian Hub](https://github.com/xian-technology/xian-hub-web)
to find a reusable contract or a complete set of contracts for a [product](/products/).
A package groups the source files that ship together. Each release records
the exact version of each file.

## Find a release

1. Open **Packages**. Search by package name, purpose or contract name.
   Choose **Product**, **Standalone**, **Standard** or **Example** to narrow the results.
2. Select a package and a version. Share the resulting URL to share that
   specific release. For example, searching for `con_pairs` finds the
   [DEX](/products/dex), including its router, helper and optional LP token template.
3. Review the roles and deployment order. Select a contract to see its source,
   lint results and version history. **View release** returns to the
   package containing that version.

Use **Contracts** for individual contracts, author searches, categories, tags,
stars and ratings. A package can contain just one contract. For example,
[Staking](/smart-contracts/staking) ships one contract and requires a platform service.

## Download and validate

Choose **Download package**, extract the ZIP and use the [CLI](/tools/xian-cli)
from the extracted directory.

```bash
xian contract bundle validate contract-bundle.json
```

The archive contains the original manifest and the contract sources it lists.
The owner repository provides application code, tests and bootstrap instructions.
Older releases without a stored manifest offer individual source downloads.

Networks created with the current genesis already have the
[DEX and nameservice contracts](/products/). Skip those steps of a deployment order; their names are taken.

## Compare deployed code

The chain stores [normalized source](/introduction/architecture-overview#contract-execution)
without comments, so its hash never equals the hash in a manifest.
Normalize the downloaded file with the compiler from the `compile` extra of
[xian-py](/tools/xian-py) (`xian-tech-py[compile]`), then compare the two texts.

```python
from pathlib import Path

from xian_compiler_core import normalize_source
from xian_py import Xian

name = "con_pairs"
source = Path("con_pairs.py").read_text()

with Xian("http://127.0.0.1:37000") as client:
    deployed = client.get_contract_source(name)

print(normalize_source(name, source) == deployed)
```

`False` means different code, or a node release with another compiler version.

## Read a release from the API

The Hub backend serves a read-only FastAPI catalog. Open `/api/v1/docs`
for the interactive reference or `/api/v1/openapi.json` for the schema.
For the local single-port example below, find a package by contract name
and inspect its latest release with these requests.

```bash
hub=http://127.0.0.1:8001
curl -fsSG "$hub/api/v1/packages" --data-urlencode 'query=con_pairs'
curl -fsS "$hub/api/v1/packages/xian-dex"
```

Search returns the latest complete public release of each match. Filter by
`kind` (`product`, `standalone`, `standard` or `example`) and page with `limit`
and `offset`. Release details include `versions`, source provenance, hashes,
deployment order, optional members and declared platform dependencies.
Check deprecation statuses before choosing a release.

Use `GET /api/v1/packages/{slug}/releases/{version}` to pin a package.
Append `/contracts/{name}` for JSON including the UTF-8 source, or
`/archive` for the ZIP when `archive_available` is true. Keep the **package
version** in both URLs even when the member has a different version.
HTTP 404 means the requested resource is unavailable. Stop on HTTP 409,
which signals an integrity failure. Compare the original manifest and source
bytes with previously trusted hashes when available.

The [MCP Hub tools](/tools/mcp-server#xian-hub-tools) support the same
workflow from an agent.

## Open in Playground

Choose **Open in Playground** on a contract version to open its source in the
Playground editor. The link carries the source in the URL fragment (`#w=...`);
the Playground asks before replacing an existing workspace. Review the source,
choose a contract name and constructor arguments, then deploy it locally in
the browser.

Check the selected version's release notes for declared platform dependencies.
The source-only share link does not install services or run a node keeper.
Contracts that depend on automatic node work need a matching node, or an
explicit service/checkpoint fixture for an offline test. See
[Curated Multi-Token Staking](/smart-contracts/staking).

## Hosting

For a local sibling workspace, run the following in `xian-hub-web`
after installing the Hub dependencies. Review the checked-out sources first.
The second command publishes the local DEX, NFT, Stable Protocol, Nameservice,
Staking and XSC-0001 bundles to the configured catalog database.

```bash
uv run alembic upgrade head
uv run python -m contracting_hub.services.showcase ..
```

Hub operators can use the supported single-port production server behind an
HTTPS reverse proxy with WebSocket forwarding:

```bash
uv run reflex run --env prod --single-port --frontend-port 8001 --backend-port 8001
```

Its app adapter preserves successful document status for declared dynamic page
links and error status for unknown routes or missing assets.
The successful shell status does not attest that a package, contract or developer exists;
an unknown identifier on a declared page route renders the client not-found view.
A raw static export needs equivalent route-aware HTML fallback and
backend/WebSocket configuration; Reflex's plain static-file server can render a
dynamic page in the browser while returning HTTP 404 for its initial document.
Avoid a blanket HTTP-200 fallback.

Opening a contract needs no saved deployment target or Playground account.
Hub operators configure the Playground address with
`CONTRACTING_HUB_PLAYGROUND_URL`; the local default is
`http://127.0.0.1:3210`.

## Related Tools

- [Playgrounds](/tools/playground)
- [Linter](/tools/linter)
- [xian-py](/tools/xian-py)
