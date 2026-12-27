# Contract Standards

Xian uses a small set of contract interface standards for tokens, NFTs,
payments, and names that other tools expect.

## Standards

- [XSC-0001](/smart-contracts/standards/xsc-0001): fungible token core
- [XSC-0002](/smart-contracts/standards/xsc-0002): optional account permits for fungible tokens
- [XSC-0003](/smart-contracts/standards/xsc-0003): streaming fungible token
- [XSC-0004](/smart-contracts/standards/xsc-0004): wrapped token
- [XSC-0005](/smart-contracts/standards/xsc-0005): non-fungible token core
- [XSC-0006](/smart-contracts/standards/xsc-0006): name resolution

Reference standards live in [`xian-xips`](https://github.com/xian-technology/xian-xips). Canonical system contracts and
product repositories implement the relevant interfaces where needed.

Account arguments in the reference contracts use 64-character lowercase
hexadecimal addresses. On a strict network, an [address](/concepts/account-security)
identifies an account whose signing keys can change. Mixed-case or uppercase spellings are
rejected before changing balances, approvals, ownership, or authority. Named
contract accounts remain exact, case-sensitive identifiers. Validate the
intended recipient before signing; contracts do not rewrite account arguments.

## How To Use Them

- implement the core function signatures exactly
- keep event names and indexed fields stable
- prefer additive extensions over incompatible signature changes
- test compatibility with wallets, dashboards, and SDK code against the
  standard surface
