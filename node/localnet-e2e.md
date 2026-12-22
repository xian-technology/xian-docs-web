# Localnet and Release Validation

The `xian-stack` localnet harness validates the integrated runtime on one
machine with five validators, the fixed Xian VM, and optional indexed services.

## Choose a Flow

| Goal | Command |
| --- | --- |
| disposable development network | [Localnet](/node/malachite-localnet) |
| Python-free validator containers | [Packaged validator rehearsal](#packaged-validator-rehearsal) |
| core Malachite chain E2E | `make localnet-e2e` |
| full Malachite integration | `make localnet-e2e LOCALNET_E2E_SUITE=full` |
| DEX and automation recovery | `make localnet-e2e LOCALNET_E2E_SUITE=dex` |
| x402 settlement | `make localnet-e2e LOCALNET_E2E_SUITE=x402` |
| load and soak | `make localnet-e2e LOCALNET_E2E_SUITE=load` |
| native release qualification | [Malachite release checks](#malachite-release-checks) |

Use the clean localnet for interactive debugging. Use the E2E or release gate
when you need recorded cross-repo evidence.

### Packaged validator rehearsal

Run `make validator-operator` in `xian-stack` with current `xian-cli` and
`xian-deploy` sibling checkouts to test the handoff first. This compares
CLI identities and file digests with deployment checks and the built image.
It initializes disposable validator and archive homes for both profiles
without starting a network.

Run `make validator-e2e` from `xian-stack` to build the unsigned
`xian-validator:local` image and test standard and MatRiCT networks in
sequence. This uses the current sibling checkouts. Each network has five
validators with separate volumes, read-only container roots and RPC ports
published on loopback. Keep ports 45200, 45203, 45206, 45209 and 45212 free.

The image runs Rust consensus and the native application. The test driver
uses Python and the JavaScript wallet on the development host. It checks
paid transactions, simulation, voting, proposals, a full restart and catch-up
after a forced stop. The MatRiCT test also recovers a wallet, spends and
withdraws private funds, and checks rejection of an already spent note.
For both profiles the driver stops one validator, obtains a signed successor
from another peer and exports a certified snapshot. It restores the snapshot
on a fresh volume without a validator key and checks that the replica catches
up to a payment committed while offline. The driver removes the disposable
containers, networks and volumes.

Use `make validator-build` to build only the image. See the
[package guide](https://github.com/xian-technology/xian-stack/blob/main/docs/VALIDATOR_IMAGE.md)
for the separate home layout, checkpoint replay and full-store snapshot recovery.
The [native deployment path](/node/installation#python-free-validator)
requires separate release approval. The integrated image remains the default.

### When each suite runs

| Event in `xian-stack` | Checks |
| --- | --- |
| Push to any branch, including names with slashes | Validate runs smoke after repository checks |
| Pull request targeting `main` | Validate runs smoke and Localnet Safety runs core |
| Pull request targeting another branch | Validate runs smoke |
| Push to `main`, including a merge | Localnet Safety also runs full; Validator Rehearsal runs the validator image test |
| Daily at 02:17 UTC | Localnet Safety runs full |
| Push a `v*` release tag | Release requires full before publishing images; Validator Rehearsal runs the validator image test |

To run a check manually, open **Actions** in `xian-stack`. Choose **Validate**
for smoke, or **Localnet Safety → Run workflow** and select `core`, `full` or
[`upgrade`](#upgrade-suite).
The manual workflow defaults to `full`. Locally, `make localnet-e2e` defaults
to `core`. Use `make release-safety` for repository validation followed by full.
Choose **Validator Rehearsal** to build the validator image from the
release-manifest pins and run the standard and MatRiCT networks.
The performance and IntentKit workflows have their own triggers.

Full runs all 12 core phases exactly once, in the same relative order and
with the same implementations. It interleaves additional checks on the same
run. Of its 40 registered phases, 39 are required by default. The optional
IntentKit x402 check becomes required when enabled.

## Run the Harness

Start with the [sibling workspace](/getting-started/dev-environment#recommended-workspace).
For the core and full suites, clone [xian-js](https://github.com/xian-technology/xian-js)
beside `xian-stack` and install Node.js 24 and npm for the private wallet.
Use matching source revisions for the node, VM and SDK.

```bash
cd xian-stack
uv sync --locked --group dev
make localnet-e2e
```

Malachite E2E starts five fresh validator processes with one-second periodic
blocks and a disposable PostgreSQL container. The runner builds the release
binary from the sibling `xian-abci` checkout. Set `LOCALNET_E2E_NODE_BIN` to
use an existing binary instead. `LOCALNET_E2E_BUILD=0` builds nothing: it
reuses the last release binary, and the full and upgrade suites then need
`LOCALNET_E2E_TEST_PROTOCOL_APP_BIN`. If a native phase fails, start a fresh run. The runner
stops the validators and database and keeps the artifacts for inspection.

The default E2E range is 27000–27032. Set `LOCALNET_E2E_PORT_OFFSET` to
change the starting port relative to 37000. For example, `-9000` starts
at 28000. Choose a range outside the host's dynamic TCP ports so outbound
connections cannot take a validator's port while it is offline.

The runner reserves a native RPC and peer port triplet per
validator, one triplet for the observer, and a separate five-triplet range
for the private-transfer network. The full suite reuses that range for the
pruning chain after the private network stops, then for the upgrade chain. Use distinct ranges for
concurrent runs.

Core and full suites require the five-validator MatRiCT+ scenario. The runner
checks that the ordinary chain has the pool disabled, stops its validators,
then runs the private network. Once that network stops, the original five
validators restart and must advance before the next phase. A missing prover or
skipped privacy phase leaves qualification incomplete.

To run the private scenario separately, choose an unused home.

```bash
make localnet-build
./scripts/prepare-matrict-localnet.sh
.venv/bin/python scripts/localnet_malachite_matrict.py --home .artifacts/malachite-matrict
```

Add `--wallet-cli-python /path/to/venv/bin/python` to check recovery with
the [terminal wallet](/tools/xian-wallet-cli#private-xian) after restart.

The full harness writes artifacts under the following path.

```text
.artifacts/localnet-e2e/<run-id>/
```

Successful runs contain `summary.json`, per-phase JSON, and the generated
network description. Each phase records a `passed`, `skipped`, or `failed`
status in its report. The summary includes skipped phases and their reasons.
When a phase fails, inspect the phase report and the validator logs.

## Coverage

### Malachite Protocol Checks

The Malachite summary records the application, SDK, product, and
native protocol phases exercised by the run. The full suite includes an optional IntentKit task
when `LOCALNET_E2E_INTENTKIT_X402=1` is set.

- A live 4/1 peer partition checks continued consensus and transaction
  progress. A 3/2 partition checks that both sides halt. The harness cuts
  consensus and mempool traffic while keeping all five RPC endpoints accessible.
- Three process crashes exercise the native application commit boundaries.
  The runner compares the receipt, resulting state, and committed nonce after
  each recovery, then follows the chain from genesis with a fresh non-voting
  observer.
- The full suite checks the monotonic committed clock, native block and
  transaction byte limits, the committed-block feed against a native
  certificate and successor header, and offline certified checkpoint
  restoration into a fresh application before rejoining the chain. If the
  donor stopped during a commit, the harness isolates it for one recovery
  restart. It checks the exported chain ID, height and both hashes against
  the stopped store before replay.
- The recovery phase also installs a successor-certified state snapshot,
  verifies a historical receipt, and checks that replica pruning cannot remove
  history inside the live evidence window. The release gate separately tests
  a successful prune with an expired-history fixture and remote signer
  replacement on a five-validator ML-DSA-65 network.

The block-limit check submits a transaction at the largest size the fee
policy and node both allow. With the default 200,000-chi cap and 16 bytes
per chi, that is 3,200,000 signed bytes. It checks rejection above this
boundary and above the 4 MiB node limit, then verifies that a batch spanning
multiple blocks respects the 8 MiB block limit.

See the [recovery guide](/node/recovery-plans) for operator recovery procedures.

### Core Suite

The default five-validator suite checks:

- The configured chain ID, peer identities, voting power, and committed application
  roots and block results at common heights.
- Live RPC version, source admission, deployment, and reads. Ledger, escrow, and
  payment router calls prove successful settlement, rollback of nested writes and
  events, and fee and nonce accounting after a failed call.
- Consensus progress during a PostgreSQL outage and recovery of the indexed
  transaction and its typed state after PostgreSQL restarts. Both suites use
  `09-bds-chain-continuity` to record `retention_watermarks` in the phase report and public
  proof. The verified index height must drop to zero during the outage to
  block pruning, then reach at least the outage transaction's height.
- A governed fee-split change and distribution of fees from a subsequent transaction.
- Private deposits, payments, wallet restoration and a withdrawal. After
  restarting all five validators, the sponsor signs the first payment again
  with a fresh nonce. Every validator must report `Note already spent.`
  The sponsor pays the failed call's fee. Notes, encrypted deliveries, spent
  serials, escrow and the public payout must stay unchanged.
- Concurrent writers, nonce ordering, crash recovery, and quorum behavior. During the
  4/1 split, a signed transfer commits on the quorum side and appears exactly once on
  every validator after healing. A transfer submitted through the previously isolated
  side confirms that transaction service resumes after the 3/2 halt.
- Catch-up from genesis on a fresh non-voting observer. The harness checks
  that the replica has no signing session, signing duty or recorded votes.
  Full-suite replay and snapshot restores repeat this check.
- Nonce checks cover rejection of a first nonce of 1,024, a valid jump of
  1,024 after a failed call, rejection of larger jumps, replay and queue
  cleanup after commit.

### IntentKit Payment Integration

Run the focused five-validator payment suite from `xian-stack` with a sibling
`xian-intentkit` checkout and the PostgreSQL client library (libpq) installed on
the host. The suite uses libpq with the Psycopg version in IntentKit's lockfile.

```bash
make localnet-e2e LOCALNET_E2E_SUITE=intentkit-x402 LOCALNET_E2E_INTENTKIT_X402=1
```

This runs bootstrap, health, live ABCI consistency, x402 settlement, and the
IntentKit x402 buyer phase. The settlement phase pays in native XIAN and a
factory-created XSC-0002 token, checking balances, consumed allowances and
replay rejection for both. A skipped phase fails this suite. The separate
`IntentKit x402 Integration` GitHub workflow uses the Malachite release pins,
runs weekly and on relevant pull requests, and supports manual dispatch.
The core suite runs independently of IntentKit.

The test uses a local HTTP seller, generated test wallets and real settlement
on the five-node chain. It checks payment state, consumed allowance and buyer/
seller balances on every validator. It supplies agent context and signer lookup
and captures the order in memory; LLM orchestration and IntentKit database
persistence are outside its coverage. No external AI-provider credentials are
needed. CI publishes source revisions, a phase summary and node report, excluding
private network/configuration files and signed payment payloads.

### Full Suite

Run `make localnet-e2e LOCALNET_E2E_SUITE=full` for core plus contract
workloads, DEX operations, validator governance, recovery and pruning.

Use the shared phase names to compare evidence across suites. For example,
`03-contract-payment` settles payments and verifies rollback. Full continues
with `03-contract-functionality` using the same contracts and balances. Add
both reports' scenario counts for the total. The BDS outage is recorded in
`09-bds-chain-continuity` and the additional pagination checks in
`10-retrieval-surfaces`. Look for fee distribution in `12-governed-fees`,
validator policy changes in `12-validator-governance` and non-voting node
sync in `21-observer-catchup`.

The mixed workload submits transactions from independent wallets concurrently.
Each wallet waits for its receipt before sending the next nonce because a
higher committed nonce cancels lower pending calls. The reported rate includes
these waits. Use the [performance guide](/node/performance) for load testing.

#### Live pruning

The full-only `27-live-pruning` phase starts a separate five-validator
chain. Only one validator prunes automatically. It keeps at least 12
blocks. The transfer-only fixture has no unbonding setting and uses short
evidence limits of three blocks and two seconds. Its genesis has a separate
chain ID, state root and signature. Keep the standard evidence policy on
networks with staking.

The harness first confirms a payment on both the pruning validator and
an archive. It waits until the validator reports that the original block
and receipt are unavailable. A failed RPC or an unrelated error fails the
check. After another payment, the validator restarts. Its earliest retained
height must hold or advance, and the newer block and receipt must survive.
The test submits a third payment, checks that pruning advances again,
reads every archived block and its results through that payment, and
compares application roots and block results across all five validators.

Inspect `27-live-pruning.json` for the payment heights, the retention floor
before and after restart, the last archived height checked and consensus
agreement. The phase measures history availability. Freed pages can remain
inside the database file for reuse.

### Upgrade Suite

Run `make localnet-e2e LOCALNET_E2E_SUITE=upgrade` to rehearse a
[protocol upgrade](/node/upgrading#protocol-upgrades) on its own. The full
suite runs the same `28-protocol-upgrade` phase last; core does not include
it. Select `upgrade` under **Localnet Safety → Run workflow** to run it in CI.

The phase starts a separate five-validator chain with schedule limits of 20
and 5 blocks. Four validators run an application built with vm-core's
test-only protocol 2. That protocol charges one more base chi per transaction.
The fifth validator runs the release build. With `LOCALNET_E2E_BUILD=1` the
harness builds the test application into its output directory. Otherwise pass
a prebuilt one with `LOCALNET_E2E_TEST_PROTOCOL_APP_BIN`.

The phase then checks these steps in order:

1. An upgrade that is cancelled before the cutoff leaves only the genesis
   entry.
2. A second upgrade is scheduled. A cancellation approved after the cutoff
   is refused, and the upgrade stays scheduled.
3. The release validator stops after the height before activation with exit
   status 86 and `protocol stop:`. A restart refuses again before it opens
   its socket.
4. The other four cross the activation height on protocol 2. A transfer
   supplied with exactly its simulated chi costs one more chi after the
   boundary.
5. The fifth validator restarts on the test build, catches up and agrees with
   the others.

Release images never contain test protocols. The image build and the release
workflow check that the release reports `supported_protocols: [1]` and no test
protocols.

## Release Safety

### Malachite Release Checks

The Stack release workflow checks out the immutable inputs in
`release-manifest.json`. It verifies the native Cargo lock hash,
runs the full Rust test suite, checks live relay and restart, rehearses
remote signer recovery, and runs the full five-validator suite before
signing the native image. Reproduce those checks from `xian-stack` with the
same pinned sibling checkouts.

```bash
cargo build --locked --release --manifest-path ../xian-abci/malachite-node/Cargo.toml
cargo test --locked --release --manifest-path ../xian-abci/malachite-node/Cargo.toml
XIAN_MALACHITE_E2E_NODE_BIN="$PWD/../xian-abci/malachite-node/target/release/xian-malachite" \
  uv run --locked pytest -q tests/test_malachite_localnet.py tests/test_malachite_signer_recovery.py
make localnet-e2e LOCALNET_E2E_SUITE=full \
  LOCALNET_E2E_NODE_BIN="$PWD/../xian-abci/malachite-node/target/release/xian-malachite"
```

Keep the pinned node source, Cargo lockfile and Linux build context
together. Cargo's lockfile omits checksums for local path dependencies.
Review the authenticated Noise transport and the compatibility patches
for duration parsing, Linux interface discovery and Hax diagnostics with
the source revision. From the matching `xian-abci` checkout,
`python3 scripts/check_malachite_patches.py` tries fresh resolutions in
temporary copies using Cargo and cargo-audit. A clean audit identifies a
candidate for review. Validate the node and Linux image before removing a
patch. Separately verify [deployment approval](/node/upgrading#independently-approve-a-deployment).

## Operational Notes

Use fresh homes and disposable validator keys. Allow enough disk space for
native consensus stores, application state, PostgreSQL, and recovery
artifacts. Run shielded phases with the wallet SDK and prover dependencies
from the same release. Keep fixture keys private and separate from any
long-lived accounts.

## Review Results

Inspect `summary.json`, the first failing phase, BDS indexed-height progress,
node application logs, Docker logs, and final app-hash agreement. Preserve the
run directory with the exact sibling SHAs when using it as release evidence.
