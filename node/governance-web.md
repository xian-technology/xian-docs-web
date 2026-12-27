# Governance Web Console

`xian-governance-web` is a validator-facing console for inspecting proposals,
creating supported proposal types, and submitting votes through the Xian
wallet, as a browser extension or on a phone through WalletConnect. It is an
optional application, not part of a validator node.

## Requirements

- Node.js and npm
- a trusted Xian RPC endpoint
- a Xian wallet with sender binding for signed actions
- an active validator account for proposal and voting actions

Read-only users can inspect governance state without validator authority.
When the connected wallet lacks sender binding, the console asks the
operator to update the wallet before requesting a signature. Read-only views
and simulations remain available.

## Run Locally

Build the [TypeScript packages](/tools/xian-js#packages) first. Clone the
console beside `xian-js` so npm can resolve its local dependencies.

```bash
git clone https://github.com/xian-technology/xian-governance-web.git
cd xian-governance-web
npm install
cp .env.example .env
```

For the first validator in a default [localnet](/node/malachite-localnet), edit `.env` before starting the server.

```bash
PORT=4173
XIAN_GOVERNANCE_HOST=127.0.0.1
XIAN_NETWORK_ID=local
XIAN_NETWORK_NAME="Local Xian"
XIAN_CHAIN_ID=xian-malachite-local-1
XIAN_RPC_URL=http://127.0.0.1:37000
XIAN_GOVERNANCE_CONTRACT=governance
XIAN_MEMBERSHIP_CONTRACT=validators
```

Run `npm run dev` and open `http://127.0.0.1:4173`. Check the displayed network and chain ID before connecting the wallet.

`XIAN_DASHBOARD_URL` is optional and used for navigation and observability.
The header displays the configured network name. A dropdown appears when the
console offers multiple networks.

## Find Your Way Around

| Page | Use it to |
| --- | --- |
| **Overview** | See what needs your vote, which payouts wait, the state of the network, and recent activity. |
| **Proposals** | Filter all proposals and open one to read its effect, its votes, and to vote. |
| **Treasury** | See what the treasury holds, and every waiting, paid, and cancelled payout. |
| **Validators** | Check validator states and the next step for an operator or candidate. |
| **Patches** | See scheduled state patches and verify a bundle against the approved hash. |
| **Rules** | Read the thresholds, delays, validator policy, and allowed vote types. |
| **New proposal** | Prepare, simulate, and sign a proposal. |

Each proposal, validator, and patch has its own address, so you can share a
link such as `/proposals/protocol/14`.

## Voting Model

The connected wallet account is the signer. Running a node or publishing an
RPC endpoint does not create voting authority.

- Only active validators can open proposals.
- Eligible voters, voting weights, and the threshold are snapshotted when a
  proposal opens.
- A validator added later cannot vote on that proposal.
- The console compares proposal creation and expiry times with microsecond
  precision. Contract timestamps without an explicit offset represent UTC.
- Delegators do not vote directly. Delegation affects later validator power
  only on networks whose policy uses stake-weighted power or stake-ranked
  membership.

The vote matrix requires these node query routes:

```text
/validators_vote/<proposal-id>
/validators_vote_records/<proposal-id>
```

### Retrying an Out-of-Chi Vote

Each wallet submission estimates the call against the latest available state
and adds the normal 2-chi margin. A deciding vote can execute more work than an
ordinary vote, including validator selection in automatic modes. Another vote
committed after estimation can therefore make the signed limit insufficient.

When a confirmed vote fails because it ran out of chi, the console offers
**Vote again** for the same choice. It reloads the proposal and voter eligibility,
simulates the call again, and requests a fresh wallet approval. Review the
updated estimate before signing. A failed paid transaction still incurs a fee;
retrying is a separate transaction.

### Chi and Validator Limits

For a `chi_cost_change` vote, enter a positive integer in chi per XIAN, such
as `500`. A higher rate lowers the XIAN fee for the same amount of chi.
The maximum is `10^61 - 1`. The contract rejects decimal literals,
including `500.0`. The console also checks the maximum validator power
(`10^12`) and maximum unbonding period (106,750 days) before signing.

### Reward Split Votes

A `reward_change` payload uses this order:

```text
[validators, burn, foundation, developers]
```

All four ratios must be numeric and non-negative, and their sum must equal one.
Zero-valued buckets are valid. The genesis default is
`[0.70, 0, 0, 0.30]`; a later vote can enable burn or foundation funding.
After approval, verify the `rewards` value on multiple nodes and inspect a
fee-paying transaction's actual reward recipients and amounts.

### Validator Policy Proposals

In **New proposal → Validator governance → Update policy**, you can set the maximum
new voting power. The node applies no penalty for downtime, so the
policy editor leaves those settings out. Investigate [signing alerts](/node/managing#signing-alerts)
before considering a separate membership proposal. If preflight simulation
rejects a proposal or vote, the console displays the contract error.

### Treasury Payouts

**New proposal → Validator governance → Treasury payout** takes a token, an amount, and a
recipient. The form shows the share of the treasury and checks the recipient. It warns when
the address has no account on this network or when nobody has deployed the contract yet.
Whoever deploys a contract with that name later gets the payout.

An approved payout [waits seven days](/concepts/governance#payouts-from-the-treasury). The
overview shows it first, with amount, recipient, and the date from which it can run. Open it
to act:

- **Cancel payout** is for the validators of that vote, also for those who voted yes or have
  left the validator set since. The page shows how much voting weight has cancelled it and
  how much is needed. You can't take a cancellation back.
- **Pay out** appears for every account once the seven days are over and the treasury holds
  enough. Nothing pays by itself.

To hear about a new payout without opening the console, set up the
[payout alert](/node/managing#waiting-treasury-payouts).

### Protocol Upgrade Proposals

**New proposal → Protocol upgrade** schedules a new protocol number. Paste the eight
component revisions from the approved release as a JSON object. The form names
missing or unknown components and shows the earliest activation height for the
configured upgrade delay. **New proposal → Upgrade cancellation** stops an upcoming
upgrade before its cancel cutoff. Approval alone does not schedule anything:
check that the proposal status becomes `scheduled`, or `applied` for a
cancellation. See [Protocol Upgrades](/node/upgrading#protocol-upgrades) for
the full procedure.

### Review and Sign

In the proposal form, review the target and arguments under **Exact call to
sign**. Use **Copy call** to copy those details, **Simulate** to check the
call against current chain state, and **Submit with wallet** to request a
signature.

## Validator Registry

The console reads the registry count, then fetches validator records in bounded
pages of 25. A refresh reads the captured number of entries; validators
registered during that scan appear on a later refresh. A failed or incomplete
scan displays an unavailable message instead of an empty registry. Previously
loaded rows remain visible with a stale-data warning when a refresh fails.

The combined server response and table still grow with the registry's lifetime
history, including exited validators.

## Operator Safety

The browser bundle verifier orders change keys by Unicode code point and
serializes strings with the node's ASCII escaping rules. Numeric-looking object
keys retain lexicographic ordering. Both bundle paste flows apply the node's
V2 JSON number rule: plain numbers must be safe integers other than `-0`.
Write larger integers as `{"__big_int__": "..."}` and fractions as
`{"__fixed__": "..."}`; the verifier rejects any bundle the node would refuse
to load. Contract amounts in V2 transaction arguments use the same canonical
numeric wrappers. Explicit null fields are preserved.
The verifier rejects duplicate change keys and direct generated-artifact patches.
For each `contract_name.__source__` change, omit `comment` or supply a plain
text string. The verifier accepts up to 1 MiB of text and 128 nesting
levels. Use the original bundle file when verifying numeric values.

In the state-patch proposal form, **Compute & use bundle hash** fills in the
patch ID, activation height, and hash from the same bundle. After any edit to
the pasted JSON, compute the hash again before submitting. To enter a hash
manually, clear the bundle JSON first.
The form estimates the earliest activation height from the next possible
block and the configured delay. If the proposal is included in a later block,
the on-chain minimum rises with that block height.

- Confirm the wallet, RPC response, manifest, and console all show the same
  chain ID. Each signed action is bound to the connected wallet account.
- Review the exact proposal target, function, payload, voter snapshot, and
  threshold before signing.
- Signed governance actions require the validator account. Use a secured
  signing wallet; the console receives approved signatures, never private keys.
- Treat state-patch approval and patch distribution as separate steps. Every
  validator needs the exact approved bundle before activation.
- Use a linked off-chain venue for discussion; the console is not a comment
  system.

See [Protocol Governance & State Patches](/node/protocol-governance) and the
[Validator Operations Runbook](/node/validator-operations-runbook).
