# xian-docs-web

[![CI](https://github.com/xian-technology/xian-docs-web/actions/workflows/validate.yml/badge.svg)](https://github.com/xian-technology/xian-docs-web/actions/workflows/validate.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

`xian-docs-web` is the source of the Xian documentation at
[docs.xian.technology](https://docs.xian.technology). It covers the whole stack for
developers, node operators and users: concepts, guides, API reference, tutorials, products
and tools.

The site is built with [VitePress](https://vitepress.dev/). When public behavior changes in
any Xian repo, the docs change with it.

## Overview

```mermaid
flowchart LR
  Repos["Xian implementation repos"] --> Changes["Public behavior changes"]
  Changes --> DocsGate["Docs impact gate"]
  DocsGate --> Content["Published content"]
  Content --> VitePress["VitePress build"]
  VitePress --> Site["docs.xian.technology"]
  Internal[".meta internal notes"] -. excluded by srcExclude .-> Excluded["Not published"]
```

| Section | Content |
| --- | --- |
| `introduction/` | what Xian is, for first-time readers |
| `getting-started/` | environment, first contract and deployment |
| `concepts/` | consensus, chi, state, time, transactions, the VM and private payments |
| `smart-contracts/` | how to write contracts |
| `tutorials/` | complete walk-throughs, from a token to a multi-contract app |
| `api/` | REST, GraphQL, WebSockets and dry runs |
| `reference/` | lookup material |
| `tools/` | SDKs, CLI, wallets and other tools |
| `node/` | running and maintaining a node |
| `products/` | DEX, NFTs, DAOs, bridge and other products |

## Quick Start

You need Node.js 22.12.0 or newer. CI builds and deploys with Node.js 24 LTS.

```bash
npm ci
npm run dev          # local server with hot reload
npm run build        # production build in .vitepress/dist
npm run preview      # look at the production build
```

## Writing Docs

- Each section is a folder with an `index.md`. A page also needs an entry in the sidebar in
  `.vitepress/config.ts`.
- Mermaid diagrams work in every page and are interactive on the site.
- Put internal notes in `.meta/`, which is never published.
- The [change workflow](https://github.com/xian-technology/xian-meta/blob/main/docs/CHANGE_WORKFLOW.md)
  says when a code change needs a docs change.

## Principles

- **Describe the present.** Explain what the stack does and how to use it, not how it
  changed. Avoid "now", "new", "still" and "no longer" unless the contrast matters for safe
  use.
- **Docs travel with the change.** A change to public behavior and its docs belong
  together.
- **Examples first.** Prefer working examples over internal terms.
- **Public and internal stay apart.** Architecture and backlog notes live in `.meta/`.

## Key Directories

- the section folders above — published content
- `public/` — static files
- `.vitepress/` — configuration, navigation, sidebar and theme
- `.meta/` — internal notes, hidden from the site

## Validation

```bash
npm ci
npm run audit:dependencies
npm run build
```

CI fails on any npm advisory, development dependencies included. The build finds broken page
links. It does not check that every page is in the sidebar or that diagrams render, so look
at both yourself.

## Related Docs

- [AGENTS.md](AGENTS.md) — guidance for AI agents and contributors
- `.meta/README.md` — index of the internal notes
- `.meta/ARCHITECTURE.md` — structure of the site
- `.meta/BACKLOG.md` — open work and follow-ups
- [`xian-meta`](https://github.com/xian-technology/xian-meta) — shared rules of the workspace

## License

MIT, see `LICENSE`.
