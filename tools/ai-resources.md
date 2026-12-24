# AI Resources

Xian offers context for AI assistants, and tools that let an agent act on the
chain. Choose by what the agent should do.

| You want to | Use |
| --- | --- |
| let a chat assistant write contracts, tests or queries | [Guides](#guides) |
| let a coding agent work with Xian projects | [Skills](#skills) |
| let an assistant read the chain and send transactions | [MCP server](/tools/mcp-server) |
| run agents with schedules and payments | [xian-intentkit](/tools/xian-intentkit) |
| let an agent sign within limits that you set | [wallet grants](/tools/xian-wallet-cli) |
| let software pay for a web request | [x402 payments](/smart-contracts/standards/xsc-0002#x402-exact-payments) |

Test generated contracts with the
[local runtime](/smart-contracts/testing/) and read them before you deploy.
Never put a private key or a recovery phrase into a prompt.

## Guides

[`xian-ai-guides`](https://github.com/xian-technology/xian-ai-guides) holds two
files. Upload them to a chat assistant and refer to them in your prompt.

| File | Use |
| --- | --- |
| `contracting-guide.md` | contracts and tests |
| `bds_graphql_schema.json` | [GraphQL](/api/graphql) queries on indexed data |

## Skills

[`xian-ai-skills`](https://github.com/xian-technology/xian-ai-skills) holds one
folder per task for coding agents such as Claude Code or Codex. Copy the folders
you need into the agent's skills directory.

```bash
git clone https://github.com/xian-technology/xian-ai-skills.git
cp -r xian-ai-skills/xian-contract-skill /path/to/agent/skills/
```

| Skill folder | Covers |
| --- | --- |
| `xian-contract-skill` | write, review and test contracts |
| `xian-sdk-skill` | Python integrations |
| `xian-dex-skill` | quotes, swaps and liquidity |
| `xian-nft-skill` | mint, list and buy NFTs |
| `xian-hub-skill` | find and verify contract packages |
| `xian-bds-skill` | indexed history and GraphQL |
| `xian-wallet-skill` | features of the browser and mobile wallets |
| `xian-wallet-cli-skill` | the terminal wallet, approvals and grants |
| `xian-node-skill` | local networks, validators and replicas |
| `xian-governance-skill` | validators, votes, patches and upgrades |
| `xian-release-skill` | releases of Xian packages |
