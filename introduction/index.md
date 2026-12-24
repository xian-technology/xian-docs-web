# What is Xian?

Xian is a blockchain platform for writing smart contracts in a restricted
subset of Python. Validators agree on the order of transactions with
Malachite and run the same compiled contract code in the Xian VM.

## How a contract works

Consider a token transfer. The contract stores a balance for each address
and exports a `transfer` function. A wallet signs a call with the recipient,
amount, network ID, nonce and execution budget. Validators check the
transaction, execute the call and commit a receipt.

A successful transfer updates both balances and can emit an event for
applications to follow. A failed assertion rolls back the contract’s writes
and events. An included transaction still consumes its nonce and, on a paid
network, incurs an [execution fee](/concepts/chi).

## Where to start

- **Check network security.** See which [post-quantum protections](/concepts/post-quantum-security)
  apply to accounts, validators, peer connections and node software.
- **Write a contract.** [Test a counter](/getting-started/first-contract)
  without a node, then [build a token](/tutorials/creating-a-token).
- **Build an application.** Use the [Python](/tools/xian-py) or
  [TypeScript](/tools/xian-js) SDK to query state, submit calls and check
  receipts. Use [BDS](/api/bds) for indexed history.
- **Learn how the network works.** Read about the [XIAN token](/concepts/xian-token),
  [governance](/concepts/governance) and the [system contracts](/reference/system-contracts).
- **Operate a network.** Follow the [architecture overview](/introduction/architecture-overview)
  and [localnet guide](/node/malachite-localnet) to start validators and
  check that they agree.
- **Explore the products.** [Products](/products/) add a name service, a DEX,
  DAOs, NFTs, a stable token and a bridge on top of the chain. The experimental [private XIAN pool](/concepts/private-xian)
  requires a dedicated genesis and test funds.
