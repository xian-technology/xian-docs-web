# Xian Wallet CLI

`xian-wallet` is a terminal wallet for people and agents. It manages encrypted
accounts, prepares and reviews transactions, and tracks receipts. An owner can
approve a transaction in the terminal or through a configured Telegram bot.
An agent can submit the signed transaction without access to the spending key.

## Install

Use Python 3.14 and uv on macOS or Linux.

```sh
uv tool install xian-tech-wallet-cli
xian-wallet --help
```

If uv reports that its executable directory is outside `PATH`, run
`uv tool update-shell` and open a fresh terminal.

The wallet uses `$XDG_STATE_HOME/xian-wallet` or `~/.local/state/xian-wallet`
for local state. Set `XIAN_WALLET_HOME` or pass `--home PATH` before the
subcommand to select a different wallet home.

## Accounts and networks

```sh
xian-wallet account create primary
xian-wallet account backup primary --out primary.backup.json
xian-wallet receive primary --qr
xian-wallet ui
```

A new account is free and works at once, on every network. It has a recovery phrase that gives
the same address in the browser and mobile wallets: [Create an account](/concepts/create-account).

`account list` and `receive` show the address that an account has on the selected network.
You can share it before the wallet has ever reached the network. A note says so until the
network has confirmed it.

If a network took over your old address, it comes first. `account upgrade NAME --out FOLDER`
gives it new keys and keeps them in the vault. After that it sends like every other account.

The vault asks for a password when an operation needs the signing key.
Keep encrypted backups in a separate location. Use `account restore-backup
FILE` to verify and restore a backup. `account restore NAME
--mnemonic-file FILE` takes an owner-only file with a recovery phrase, and also finds
older addresses and other used accounts of the phrase. Without a connection, run
`account search NAME` later.
`account watch NAME ADDRESS` adds a public address for balance checks and
transaction preparation.

### One backup file for every Xian wallet

```sh
xian-wallet account backup --all --out my-wallet.json
xian-wallet account restore-backup my-wallet.json
```

The first command saves all accounts, also those with changed keys, in the encrypted file that
the browser and mobile wallets import. The second one opens such a file from any of the three
wallets and adds its accounts to those you have. It replaces none of them, and it says what it
could not take over. Contacts, watched addresses and private XIAN are not in the file that this
wallet writes.

The browser and mobile wallets work differently: importing a file there replaces the accounts
of that wallet, and the password of the file becomes the password of the wallet.

### Approve offline and change keys

A machine that is never connected can't ask the network which kind of account it needs. Tell it
once, with `network add … --strict-accounts`, before you create the account. It can then sign
with `approve` from the first transaction on, and a connected machine prepares and submits.

After a change of the keys, or for an old address, give the offline machine the current public
record: `account export-authority NAME --out authority.json` on your own verifying node, then
`approve PROPOSAL --account NAME --authority authority.json --out approval.json`.

If somebody may have seen the keys, `account change-keys rotate` replaces them and the address
stays the same. Afterwards you need the new backup files, because the recovery phrase alone
no longer opens the account. `account change-keys recover` does the same if only the
recovery keys are left. Save the new master backup in a second place before you submit.
Then `account add-keys NAME --active-backup FILE` takes the new keys into the vault.

To give an address of the old network its first new keys, use `account upgrade --out FOLDER`.
See [Move your old XIAN](/concepts/move-old-xian).

The [wallet guide](https://github.com/xian-technology/xian-wallet-cli/blob/main/docs/WALLET.md) has every command for this.

The default node RPC is `http://127.0.0.1:26657`. Use the [node CLI](/tools/xian-cli)
to start a local network. The first localnet validator uses `http://127.0.0.1:37000` by default. To save a different RPC, obtain the chain ID and
first-block hash from a trusted source and add a network profile.

```sh
xian-wallet network add dev "$RPC_URL" --chain-id "$CHAIN_ID" --first-block-hash "$FIRST_BLOCK_HASH"
xian-wallet --network dev network check
xian-wallet network use dev
```

Named profiles accept loopback RPCs and HTTPS RPCs. The node must be synced and
serve block 1. Use the global `--network NAME` option to select a profile for a
single command.

Once you add a profile, the wallet requires at least one saved profile. To
replace the active profile, use `network use NAME` to select another, then
remove the old profile with `network remove NAME`.

## See what your XIAN is worth

```sh
xian-wallet network dollar-token main con_usd
xian-wallet balance primary --in EUR
xian-wallet ui --in EUR
```

The price comes from the DEX of the network, by the pool of XIAN with a token that is
worth one US dollar. You say once which token that is. Only use one you trust, because
anyone can create a token with a similar name. For other currencies than the dollar, the
wallet asks `api.frankfurter.dev` for the exchange rate of the European Central Bank.
The service learns the currency and your IP address, not your account.

The amount is an estimate. Without `--in`, the wallet asks nobody for a price.

## Send and track a transfer

Fund the account on the selected network. Set `RECIPIENT` to the recipient's
public address, a saved contact or `@name` for a registered name.

```sh
xian-wallet prepare --from primary --to "$RECIPIENT" --amount 1.25 --out proposal.json
xian-wallet approve proposal.json --account primary --out approval.json --textual
xian-wallet submit proposal.json --approval approval.json
```

Use `--amount max` to send the available balance. For native XIAN the
wallet reserves the full supplied chi budget on paid networks and rounds
the amount down to eight decimal places. An automatic budget allows one extra
chi for the length of the final amount, up to the network cap. On a free
network you can send the exact balance. The chi limit still applies.

**Estimated fee** prices the simulation. **Fee reservation** covers the full
signed budget. An offline preview shows the saved chi limit and cannot
confirm the current fee in XIAN.

Preparation simulates the transfer. Review the exact amount, sender, recipient,
network, chi limit, and expiry before signing. Use `--token CONTRACT` with
`prepare` for a fungible-token transfer, or `prepare-call` for a typed contract
call. Use a plain decimal string for transfer amounts and
`{"__fixed__":"1.25"}` for fractional values in generic contract arguments.

The wallet shows the full address behind a name and keeps it in the proposal, so
the payment still goes there if somebody else gets the name later.

`portfolio ACCOUNT` shows native and watched-token balances. On a node with a
history it also lists XSC-0001 tokens on the address that you never added. Use
`activity --refresh` to check locally tracked approvals and receipts against
the selected node. `incoming ACCOUNT --token CONTRACT` reads a page of
BDS-indexed transfers with amounts represented as exact decimal strings. Use
the returned `next_offset` to continue scanning.

A duplicate mempool response means the node has already seen these bytes.
The wallet reports `pending` until a receipt confirms the outcome.

If submission is interrupted or reports `pending`, use `receipt TX_HASH`
with the hash in the approval file. Retrying with the same proposal and
approval uses the same signed transaction.

The wallet prepares nothing new for this account while an outcome is unknown
(`earlier_transaction_open`, for up to 10 minutes). If a transaction went through
although its answer was lost, the wallet refuses to prepare the same one again
until you have looked it up with `receipt` (`earlier_transaction_completed`).

## Get a name

Others can pay you with a name instead of an address. Registering takes two
proposals: the permission for exactly the price, then the registration with the
same command.

```sh
xian-wallet names find lieselotte
xian-wallet names register lieselotte --from primary --out step1.json
xian-wallet names register lieselotte --from primary --out step2.json
xian-wallet names use lieselotte --from primary --out use.json
```

This buys the name for one period. Add `--forever` to both `register` commands, or to
`names renew` later, and it never ends. `names find` shows both prices.

`names show ACCOUNT` lists your names and how long you have them. `names renew`
adds another period. `names use` chooses the name that others see for your address.

## Find the apps

```sh
xian-wallet apps
```

This lists the apps for Xian on the selected network with their web addresses, the same
ones as in the browser and mobile wallets. An app that has no address on this network is
not in the list.

## Rename or remove an account

`account rename OLD NEW` changes the name on this device. `account remove NAME
--backup FILE` first checks that the backup opens and belongs to this account.
Without a backup, the wallet asks for the full address after `--without-backup`.
The account can then be lost for good.

## Stake

Choose a validator, prepare the permission for exactly this amount, approve and
submit it. Then run the same command again for the stake itself.

```sh
xian-wallet staking validators
xian-wallet staking stake "$VALIDATOR" 100 --from primary --out step1.json
xian-wallet staking stake "$VALIDATOR" 100 --from primary --out step2.json
```

`staking show ACCOUNT` shows your stake, the rewards and what is on its way out.
`staking collect VALIDATOR` moves the rewards to your balance. `staking take-out
VALIDATOR AMOUNT` takes out a part, and without an amount everything. Once it is
free, `staking fetch NUMBER` moves it to your balance; `staking show` has the
number and the date. Each command prepares a proposal and says what it costs.
`xian-wallet ui` has the same steps under **Staking**.

[Stake Your XIAN](/concepts/stake-xian) explains what you can lose and what the
states of a validator mean.

## Approve a transfer for an agent

Run the signer under a separate OS identity or on a separate host. Give the
agent a copy of the request token. Keep the account, vault password, and
signer configuration with the owner. Use a random request token of at least
32 ASCII letters or digits, stored in an owner-only file.

On the signer host, start the service with a Unix socket in an
owner-controlled directory.

```sh
xian-wallet agent serve --socket "$SIGNER_SOCKET" --request-token-file request.token
```

Review requests in the **Approvals** tab of `xian-wallet ui`. For Telegram
review, configure a dedicated bot with `--telegram-token-file`,
`--telegram-owner-id`, `--telegram-account`, and `--password-file` on
`agent serve`. The configured owner opens the bot's private chat and approves
or declines the exact proposal from that chat.

The agent prepares a proposal on the same network and connects to the signer
socket. Use an SSH-forwarded socket when the agent runs under a different
identity or on a different host.

```sh
xian-wallet --json agent request proposal.json --socket "$SIGNER_SOCKET" --token-file request.token
xian-wallet --json agent fetch "$PROPOSAL_ID" --socket "$SIGNER_SOCKET" --token-file request.token --out approval.json
xian-wallet --json submit proposal.json --approval approval.json
```

Use the full proposal ID from the preparation result. Poll `fetch` until the
owner approves or declines, or the proposal expires. `fetch` writes an approval
file when a signed approval is available.

For recurring transfers, the owner can use `grant create` to authorize a
specific account, network, token, and recipient with per-transfer and total
amount and chi limits plus an expiry. Enable grant signing by starting
`agent serve` with `--password-file`. The agent uses `agent authorize` with
the grant credential. `grant revoke` stops future signing. Previously issued
approvals remain relayable for their signed transactions.

With the global `--json` flag, command results use the
`xian-wallet-cli/v1` schema and contain either `data` or `error`.
A `completed` submission reports a successful finalized transaction.

## Advanced workflows

- Use `dex quote`, `dex allowance`, and `dex prepare` for a swap over up to three
  pools with an explicit spend allowance and minimum output. Use `nft inspect` and
  `nft transfer` for XSC-0005 ownership and transfers.
- Use `message sign` and `message verify` with the chain-bound Xian message
  envelope. Accounts with new keys sign transactions, not messages. WalletConnect requires Node.js 22 or later, `walletconnect setup`,
  and a Reown project ID. After a CLI upgrade, rerun `walletconnect setup`
  if pairing reports that the installed transport files are out of date.
  If an intent includes `expectedSender`, it must
  match the signing account. If the request or session expires during review,
  ask the site for a fresh request.
- Use `x402 quote`, `x402 approve`, and `x402 submit` for exact GET payments.
  Quote with `--asset currency` for XIAN or the deployed contract name of an
  [XSC-0002 token](/smart-contracts/standards/xsc-0002#x402-exact-payments).
  Approve with `x402 approve offer.json --account NAME --out payment.json`. A new
  account needs one earlier transaction for this. The wallet checks token support
  and reads the permit nonce from the selected token.

## Private XIAN

Use a trusted node on a [`matrict` network](/node/malachite-localnet#start-with-the-experimental-private-pool).
The terminal wallet uses the Python SDK for [transaction encoding](/concepts/private-xian#transaction-size)
and a pinned local wallet bundle for private records. Use
compatible builds of both.

For a source-built localnet, place [xian-wallet-cli](https://github.com/xian-technology/xian-wallet-cli)
beside the matching `xian-py` and `xian-contracting` checkouts. Run from
the workspace root with Python 3.14 and Node.js 24. Choose unused directories.

```sh
uv venv --python 3.14 .wallet-env
uv pip install --python .wallet-env/bin/python ./xian-wallet-cli ./xian-py \
  ./xian-contracting/packages/xian-accounts ./xian-contracting/packages/xian-runtime-types
.wallet-env/bin/xian-wallet private --help
sh xian-wallet-cli/scripts/install-matrict-engine.sh "$HOME/xian-matrict-sdk"
export PATH="$PWD/.wallet-env/bin:$PATH"
export XIAN_MATRICT_ENGINE="$HOME/xian-matrict-sdk/wallet-engine.json"
export XIAN_MATRICT_ENGINE_SHA256="PASTE_THE_INSTALLER_DIGEST"
```

Use the SHA-256 printed by the trusted installer. Save it separately from the bundle in your protected local configuration. The CLI ignores wallet executables on `PATH`. It checks the owner-only bundle and the absolute Node executable before each launch. Keep Node, its libraries and installation directories under trusted control. After a runtime or SDK change, rebuild from trusted sources in a new location and approve the new digest. Never recalculate the pin from an existing file at launch or accept a pin from an invoice.

The pinned build supports experimental pool-paid fees on opted-in test networks. For SDK development you can also package a trusted matching local `xian-js` checkout. From the `xian-wallet-cli` directory, choose a new bundle file and save the resulting digest separately.

```sh
(cd ../xian-js && npm ci --ignore-scripts && npm run build)
export XIAN_MATRICT_ENGINE="$HOME/xian-local-wallet-engine.json"
XIAN_MATRICT_ENGINE_SHA256=$(node scripts/pack-matrict-engine.mjs ../xian-js "$XIAN_MATRICT_ENGINE")
export XIAN_MATRICT_ENGINE_SHA256
```

Use the **Private XIAN** tab or the commands below.

### Receive

Create an encrypted private wallet on the recipient’s machine and issue a one-time invoice. Keep the wallet backup and its password. Give the payer the complete invoice file.

```sh
xian-wallet private create --out recipient.wallet
xian-wallet account backup --private-wallet recipient.wallet --out recipient.backup
xian-wallet receive --private-wallet recipient.wallet --out receive.xmi
```

### Deposit and pay

Use the sender’s private wallet and a funded public fee payer. The `private` commands and `send` accept decimal XIAN with up to eight fractional digits. The `shielded` scripting commands take integer atoms. One XIAN is 100,000,000 atoms.

1. Run `xian-wallet private deposit sender.wallet --from primary --amount 1.25 --out allowance.json`. This first proposal permits the pool to take exactly this amount. Your validating node simulates it and sees the payer, the pool and the amount. Approve and submit it, then wait for its successful receipt.
2. Run the same command again with a new file, for example `--out deposit.json`. The permission now matches, so this prepares the deposit itself. Approve and submit it. To remove an unused permission, prepare `xian-wallet private revoke --from primary --out revoke.json`, then approve and submit it.
3. For a private payment, check the invoice fingerprint, amount, fee payer, network and highest fee. `--review-only` shows them before a spend record exists. Anyone with the file that you create afterwards can submit the approved movement, so keep it on your machine. The signature of the fee payer only authorizes the fee.

Each command shows its fee limit in XIAN: an estimate of your node for the permission, and the usual limit for the other steps. `--chi-limit` sets another one. The CLI checks that the public account can pay before it builds the record.

A payment always uses two private pieces. When your balance is one single piece, `xian-wallet private prepare-spending sender.wallet --from primary --out prepare.json` adds an empty second one for the network fee. `private status` tells you when this is needed, and the largest amount one payment can move.

The account `primary` pays the fee and signs with the vault password. The CLI checks the fee limit against the selected validating node’s current transaction limit before private record preparation and again when signing the fee-paying transaction. [Chi costs](/reference/chi-costs#native-private-payments)

```sh
xian-wallet send --private-wallet sender.wallet --from primary --to receive.xmi --amount 1.25 --out pay.json
xian-wallet approve pay.json --account primary --out pay.approval.json
xian-wallet submit pay.json --approval pay.approval.json
```

Check the proposal ID from local preparation when approving the fee. You can enforce the match with `approve --expected-proposal-id ID`. To withdraw, use `xian-wallet private withdraw sender.wallet --from primary --amount 1.25 --out withdrawal.json`, then approve and submit it. The XIAN goes to the account of the fee payer, or to the one you name with `--to PUBLIC_ADDRESS`. The withdrawal amount and destination are public.

### Pay the fee from private XIAN

Only a fresh experimental network built with `private_fees=True` and the matching local wallet engine supports this command. Use test funds. The existing public fee and optional sponsor workflows remain available.

Preview a private invoice payment on the owner's machine. The preview verifies the pool checkpoint and reads the encrypted wallet locally without requesting its password or signing. It requests the same capabilities and price in every mode. A remote node can still observe your connection and timing. Submission verifies the complete history.

```sh
xian-wallet private spend private.wallet --invoice bob.invoice --amount 200 --review-only
```

Check the chain, pool, invoice fingerprint, amount, fee and total. If the review shows exactly 180 XIAN in fees, the following command prompts for approval and submits once. Choose a new hash file each time.

```sh
xian-wallet private spend private.wallet --invoice bob.invoice --amount 200 --fee 180 --receipt payment.hash
```

For a withdrawal, replace `--invoice bob.invoice` with `--withdraw-to PUBLIC_ADDRESS`. The amount is the net payout. Review its own fee. A changed price stops submission. Interactive submission prompts for confirmation.

For unattended submission, have the owner review the preview from `xian-wallet --json private spend ... --review-only`. Retain its `data.review_id` locally. Pass `--authorize-and-submit --review-id APPROVED_ID` together with the exact `--fee` and a new `--receipt` path. JSON submission requires these options. The ID binds the chain and first block, pool, mode, exact invoice or withdrawal destination, amount, fee and encrypted wallet state. A changed wallet, including a sync that rewrites the backup, requires a fresh review. The ID checks consistency with a prior preview. It cannot authenticate the owner. Never automatically approve a freshly recomputed ID. Keep the password and approval process under owner control.

The original two-proof payment needs four spendable notes in two separate pairs and enough cover for two disjoint sets of 100 references. A withdrawal needs one pair and 100 references. A sufficient total balance alone may be unusable. This mode never falls back to a public payer.

For the experimental single-proof payment, the network must also enable `single_proof_fees=True` at genesis. Use a matching local SDK and test funds. Preview it explicitly.

```sh
xian-wallet private spend private.wallet --invoice bob.invoice --amount 200 --single-proof --review-only
```

Check the exact fee and keep `--single-proof` when submitting. For example, if you approve a quoted fee of 90 XIAN, replace `--review-only` with `--fee 90 --receipt payment.hash`. The two selected notes must cover 290 XIAN together. The recipient receives 200 XIAN. There is no automatic switch to a different fee mode. Withdrawals already use one proof and do not accept this option.

In both modes the fee and operation are public. No public payer address is supplied. The submission node may observe your network address. Single-proof payments have a recognizable format and need independent review before use with real funds.

The hash file is saved before broadcast. Admission alone does not mean the transaction is final. After an interruption check the saved hash and sync the private wallet before trying again. A submitted frame can still be relayed. Keep invoices, signed records and wallet files private.

### Encrypt an invoice and ask a sponsor to pay the fee

Use the `private` subcommands below on the experimental network with test
funds. An optional sponsor pays the public fee for a private payment.
The sponsor does not need your wallet, password, invoice, amount or public
account. A shared sponsor can reduce links to your usual account. Anyone
watching the chain still sees the fee payer, timing and candidate inputs.
The sponsor can link your handoff to the payment. Network and messaging
metadata may identify you.

The recipient runs these commands locally.

```sh
xian-wallet private exchange-key --out invoice.key
xian-wallet private receive recipient.wallet --invoice-key-file invoice.key --out invoice.enc
```

Give the payer the encrypted invoice. Transfer its fresh key over a separate,
authenticated private channel. Confirm the full SHA-256 fingerprint of the
**decrypted** invoice independently. Keep key files owner-only (0600).
For a self-funded payment, use `private send sender.wallet --from primary`
with `--invoice-key-file invoice.key --to invoice.enc` and the usual amount
and output options.

For a sponsored payment, agree on the sponsor's public address and use a
different fresh key. Replace uppercase placeholders with verified values.
The private owner runs these commands and reviews the amount, recipient,
pool and sponsor before authorizing the payment.

```sh
xian-wallet private exchange-key --out sponsor.key
xian-wallet private request-sponsor sender.wallet --amount 1.25 \
  --to invoice.enc --invoice-key-file invoice.key --invoice-fingerprint FINGERPRINT \
  --sponsor SPONSOR_ADDRESS --key-file sponsor.key --delay-seconds 120 --out request.enc
```

Share only `request.enc` with that sponsor. Transfer its key separately
and authenticate the printed request ID. Never reuse either key.
**Sharing the record authorizes the movement.** The sponsor wallet waits
for the requested delay (0 to 2,700 seconds), then accepts requests for
15 minutes. Anyone with the decrypted record can submit it immediately
or after expiry with another fee payer. The chain does not enforce this
window or the requested sponsor. Check committed balances and receipts
before creating another payment.

The sponsor uses a separate wallet and a funded public account.
The local verifier checks the record against authenticated history.
A successful check creates an unsigned proposal. A competing transaction
can still cause a fee on failure. Review the fee, record digest, network
and proposal ID before approving.

```sh
xian-wallet private sponsor request.enc --from primary --key-file sponsor.key \
  --request-id REQUEST_ID --max-chi 43800 --out pay.json
xian-wallet preview pay.json
xian-wallet approve pay.json --account primary --expected-proposal-id PROPOSAL_ID --out pay.approval.json
xian-wallet submit pay.json --approval pay.approval.json
```

The proposal expires within five minutes and at the latest when the
request expires. Check `receipt TX_HASH` before retrying. Keep the
proposal on the sponsor's machine. This flow accepts only private
payments. Deposits and withdrawals retain their public boundaries.

### Check a receipt or recover

Use `receipt TX_HASH` or `activity --private --refresh` to check a submitted transaction. If submission was interrupted, keep the original proposal and approval files. Check their transaction hash on your validating node. You can retry the same signed bytes while the outcome is unresolved. A fresh balance scan only shows committed activity. Check the recipient’s private balance with `balance --private-wallet recipient.wallet`.

On a fresh installation, run `account restore-backup recipient.backup --private-out restored.wallet`. Check `balance --private-wallet restored.wallet` on the original chain and pool to rediscover received notes. The public fee payer has separate signing and recovery credentials. [Wallet workflows guide](https://github.com/xian-technology/xian-wallet-cli/blob/main/docs/WALLET.md)
