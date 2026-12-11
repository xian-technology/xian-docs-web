# What is Xian?

Xian is a Python-authored platform for programmable decentralized systems. It
combines a deterministic contract language, a node/runtime stack, SDKs,
operator tooling, optional indexed services, and an experimental native XIAN payment pool into one ecosystem.

::: warning Network status
The current codebase has no active public testnet or mainnet. Use local or
operator-managed networks. The checked-in `xian-mainnet-1` manifest is a launch
rehearsal asset, not a public endpoint announcement.
:::

The important framing is that Xian is not only "a smart-contract language." It
is the full path from contract authoring to node operations to application
integration.

## What You Build With It

With Xian you can build:

- public smart-contract applications such as tokens, registries, DEX flows, and
  workflow backends
- application-specific networks and validator-operated decentralized services
- backend services, wallets, agents, and automations that interact with those
  contracts through Python and TypeScript SDKs
- opt-in private payments in native XIAN on isolated experimental networks

## What Makes Xian Different

### Python Authorship

Contracts are written in a restricted, deterministic Python subset. That keeps
contract code readable for normal software teams while enforcing
sandboxing, metering, and deterministic state transitions.

### Fixed Xian VM Runtime

Python is the source language. Validators execute deployed contracts through
the fixed `xian_vm_v2` runtime using validator-derived canonical IR.

### Full Operator Stack

The maintained repos cover the operator path end to end:

- `xian-cli` for network and node workflows
- `xian-stack` for Docker topology, localnet, monitoring, and sidecars
- `xian-abci` for the native Malachite node and deterministic application
- `xian-configs` for canonical network bundles and contract bundles

### Software-Friendly Integration

Xian ships the surfaces application teams usually need in practice:

- `xian-py` and `xian-js`
- browser and mobile wallets
- dashboard REST and WebSocket feeds
- BDS-backed indexed reads and optional GraphQL
- a contract hub, playground and MCP server

## Private XIAN payments

An experimental native XIAN payment pool can be selected at genesis for a local network. Wallets create proofs and encrypt notes for recipients. Validators verify the payments and account for the funds. See [Private XIAN payments](/concepts/private-xian).

## Start Here

- [Architecture Overview](/introduction/architecture-overview) for the repo and
  runtime map
- [Why Python?](/introduction/why-python) for the language and product thesis
- [Quickstart](/getting-started/) for the smallest setup that matches your goal
- [Core Concepts](/concepts/) for the runtime model, Xian VM, and private payment pool
