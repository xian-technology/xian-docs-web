# Where to run your code

A Xian application can combine contracts, application services and an indexer.
Choose where each operation belongs by asking who must verify the result.

| Task | Where it runs | Why |
| --- | --- | --- |
| Check a balance and debit an account | Contract | Every validator applies the same rules to committed state. |
| Show a user their balance | SDK or node query | A read needs no signed transaction. |
| Search a month of transfers | [BDS](/api/bds) or an application index | Indexed history supports filtering and pagination. Check the indexed height. |
| Fetch an external price | Off-chain service | Contracts cannot make network requests. Validate the authority and freshness of any submitted price. |
| Trigger a scheduled payment | Off-chain worker and contract | A worker submits the call. The contract checks block time and whether payment is due. |

## Local tests and network execution

Use [ContractingClient](/smart-contracts/testing/) to test exports against
isolated state. You can choose a test signer and set up balances directly.
A local test does not exercise transaction signatures, consensus or the
node’s fee policy.

Use a [localnet](/node/malachite-localnet) to test the complete path.
Sign with a funded development account, submit through RPC and check the
[receipt](/concepts/transaction-lifecycle) before reading the result.
Enable the indexer separately if the application needs historical queries.
