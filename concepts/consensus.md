# Consensus & Finality

Xian uses Byzantine fault-tolerant consensus to agree on the block sequence.
Malachite runs fresh Xian networks and CometBFT runs the manifest-backed stack.
Verify the node's binary against your network's
[release recipe](/node/upgrading#consensus-backend-compatibility).

## What Malachite Does

Malachite coordinates block proposals and validator votes. The Xian Rust
node uses Malachite certificates to record decisions and synchronize with
archival peers. It handles transaction admission and relay and publishes
the [committed block and receipt feed](/api/#malachite-committed-history).
Use [Malachite Localnet](/node/malachite-localnet) to run a fresh development
chain.

## What CometBFT Does

- gossips transactions and blocks between peers
- orders transactions into blocks
- coordinates validator voting
- finalizes blocks once the validator threshold is reached

## What Xian Adds

Xian provides the deterministic application behind that consensus engine:

- contract execution
- state storage and app-hash generation
- query surfaces
- node-local runtime features such as simulation, metrics, and indexed services

## Finality Model

Once a block is committed, it is final. Xian does not use probabilistic
reorg-style finality.

Consensus starts at round zero for each height. Validators can move to a later
round at the same height when they cannot agree on a proposal. In CometBFT, the proposal
timeout controls how long a validator waits in that round for the proposal
block before voting nil. See
[CometBFT configuration](/node/configuration#rendered-home).

## Validator and peer keys

A network selects a consensus key suite at genesis. On an ML-DSA-65 network,
validators sign proposals and votes with their dedicated FIPS 204 consensus
keys. A valid commit carries precommits from strictly more than two thirds of
the relevant voting power. Safety assumes less than one third Byzantine
voting power. Progress also depends on timely communication among a quorum.
A validator's account, consensus signing key, and peer identity have separate
roles. See [Malachite networking and signing keys](/node/#fresh-malachite-network)
for the native transport and deployment requirements.

CometBFT uses Ed25519 and X25519 for peer transport even when consensus
uses ML-DSA-65. A peer connection alone cannot authenticate a validator
commit or a bootstrap checkpoint. A peer transport break can isolate a node
or prevent progress.

### Private validator links

Operators of a fixed validator set can put peer traffic inside a WireGuard
mesh. Give each pair of peers a distinct, randomly generated 256-bit preshared
key through an independently authenticated channel. WireGuard mixes this
secret into the handshake. If Curve25519 fails, an outsider still needs the
pair's secret to exchange authenticated transport data. A compromised peer
can withhold traffic, and a compromised host can expose its own pairwise
secrets. If elliptic-curve key exchange fails, later disclosure of a
preshared key also puts recorded traffic from that key's lifetime at risk.
For a fully connected set of `n` nodes, operators maintain
`n(n−1)/2` secrets across the mesh. [WireGuard protocol](https://www.wireguard.com/protocol/)

In `xian-deploy`, set `xian_private_validator_transport` in the private
inventory. It identifies an operator-provisioned namespace anchor container,
its WireGuard interface and its enrolled peers. Each entry binds a WireGuard
public key to a Comet peer ID and literal overlay IP address. Configure the
same peers in the node profile. Keep preshared keys in the hosts' WireGuard
configuration. Keep discovery, public RPC, public P2P, metrics and dashboard
services off the private validator. An attached node uses the anchor's
immutable container ID and exposes RPC on loopback inside the namespace.

The operator controls the host, the underlay and the anchor. Deployment and
restart verify the approved peer set and that peer routes use WireGuard.
The namespace permits loopback and WireGuard as its active interfaces.
Linux kernel fallback tunnel devices can remain present only in their
recognized, down, unaddressed and unrouted form. A regular Docker network
or a missing pairwise key fails the check. Public full nodes continue to use
Comet's stock peer handshake. Release and bootstrap trust still require
independently obtained pins. [Deployment approval](/node/upgrading#independently-approve-a-deployment)

## Block Time

Contract time comes from the finalized block timestamp. Malachite proposes
time from the validator host clock and checks it against the certified parent
and the receiving validator's clock. Follow the
[validator clock requirements](/node/malachite-localnet#synchronize-validator-host-clocks).

CometBFT uses the
genesis time for the first block. For subsequent blocks, it takes the
voting-power-weighted median of timestamps in the previous block's commit
votes. See [CometBFT block construction](https://github.com/cometbft/cometbft/blob/v0.40.0/state/state.go#L216-L275).

That means:

- `now` in contracts uses chain time
- every transaction in the same block sees the same `now`
- consensus preserves nanosecond timestamps; contract `now` has UTC
  microsecond precision
- block policy controls when new blocks appear during idle periods

See [Time & Block Policy](/concepts/time-and-blocks) for precision, scheduling
and deadline rules.

## Version Discipline

Consensus depends on validators producing the same application state. In Xian,
validators must stay aligned on:

- network configuration
- `xian-abci` and `xian-contracting` versions
- the fixed `xian_vm_v2` runtime and gas policy
- the canonical Rust compiler and validator-derived VM IR
