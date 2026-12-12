# Quickstart

Write and test your first contract offline. Start a local node when you’re
ready to submit transactions, estimate fees or query chain state.

| Goal | Start here | Check your result |
| --- | --- | --- |
| Write a contract | [Install the compiler and VM](./dev-environment#contract-only-setup), then [test a counter](./first-contract) | Both tests pass, including the rejected reset. |
| Run a network | [Set up the workspace](./dev-environment#recommended-workspace) and [start Malachite](/node/malachite-localnet) | `/ready` succeeds and the height advances. |
| Deploy a contract | [Submit source and read state](./deploying) | The receipt reports success and the stored balance matches the constructor. |
| Connect an app | Configure [Python](/tools/xian-py) or [TypeScript](/tools/xian-js) with your node URL | Read the balance of a funded local account. |
| Explore history | [Enable BDS](/api/bds) | The indexed height catches up with the node. |

The examples use test funds. There is no public testnet or mainnet.
