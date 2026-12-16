# Consensus & Finality

Xian uses Malachite Byzantine fault-tolerant consensus to agree on the block
sequence. The native node coordinates block proposals and validator votes,
relays pending transactions, and synchronizes certified decisions with its
peers. Start a [localnet](/node/malachite-localnet) to try these workflows.

## Finality Model

Consensus starts at round zero for each height. Validators can progress to a
later round when agreement fails. A valid commit carries precommits from
strictly more than two thirds of the relevant voting power. Safety assumes
less than one third Byzantine voting power. Progress also requires timely
communication among a quorum.

A committed block has deterministic finality. The node publishes it after
the Rust store and Xian application agree on its committed checkpoint. Clients
can consume the [committed block and receipt feed](/api/#malachite-committed-history).
Validator-set updates apply two heights after the block that committed them.

## Validator and Peer Keys

The genesis selects the consensus key suite. On an ML-DSA-65 network,
validators sign proposals and votes with dedicated FIPS 204 consensus keys.
The validator account, consensus key, and networking identity have separate
roles. Native deployments also require a separate ML-DSA-65 peer key.
Consensus, sync and transaction relay connections use mutual TLS 1.3 with
X25519MLKEM768 and pinned peer keys. Consensus checks the Ed25519 libp2p
identity inside TLS against the same roster. The handshake binds the service
and genesis domain. This profile disables session resumption, early data and
classical fallback. A roster entry gives a node
network access without granting any voting power.
Use an operator-managed authenticated private network for validator traffic.
[Prepare a fresh network](/node/#fresh-malachite-network) or
[check the network's post-quantum protections](/concepts/post-quantum-security).

## Block Time

Contract time comes from the finalized block timestamp. Malachite proposes
time from the validator host clock and checks it against the certified parent
and the receiving validator's clock. Historical replay validates committed
time independently of the local clock.

All transactions in one block see the same time. Consensus preserves
nanosecond timestamps and contract `now` exposes UTC microseconds. See
[Time and Block Policy](/concepts/time-and-blocks) and
[validator clock requirements](/node/malachite-localnet#synchronize-validator-host-clocks).

## Version Discipline

Validators must use the agreed genesis, a compatible pinned node and
application release, and the same compiler, VM, execution policy, and
governed state-patch bundles. See [Upgrading](/node/upgrading) for coordinated
changes.
