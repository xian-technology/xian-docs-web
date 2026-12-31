# Localnet and Release Validation

The test suites in `xian-stack` start real validators on one machine and check
that they agree. Use them before a release or after a change to the node, the VM
or a system contract. For everyday development, start a
[localnet](/node/malachite-localnet) instead.

## Choose a Suite

| Goal | Command in `xian-stack` |
| --- | --- |
| Core chain checks | `make localnet-e2e` |
| Everything, including governance, recovery, pruning and upgrades | `make localnet-e2e LOCALNET_E2E_SUITE=full` |
| DEX and automation | `make localnet-e2e LOCALNET_E2E_SUITE=dex` |
| x402 settlement | `make localnet-e2e LOCALNET_E2E_SUITE=x402` |
| Load and soak | `make localnet-e2e LOCALNET_E2E_SUITE=load` |
| Protocol upgrade | `make localnet-e2e LOCALNET_E2E_SUITE=upgrade` |
| Validator containers without Python | `make validator-e2e` |

## Run the Harness

Start with the [sibling workspace](/getting-started/dev-environment#recommended-workspace).
The core and full suites also need [xian-js](https://github.com/xian-technology/xian-js)
beside `xian-stack`, Node.js 24, npm and either Docker or Podman.

```bash
cd xian-stack
uv sync --locked --group dev
make localnet-e2e
```

Docker is the default. To run PostgreSQL with Podman, start your Podman
machine on macOS and run `make localnet-e2e XIAN_CONTAINER_RUNTIME=podman`.
The validator processes still run on the host.

The harness builds the node, starts five validators with one-second blocks and a
PostgreSQL container, runs the phases and stops everything. If a phase fails,
start a fresh run.

| Variable | Effect |
| --- | --- |
| `LOCALNET_E2E_NODE_BIN` | use this node binary instead of building one |
| `LOCALNET_E2E_BUILD=0` | use existing binaries. For `full` or `upgrade`, supply the test application below |
| `LOCALNET_E2E_TEST_PROTOCOL_APP_BIN` | path to an isolated test application built with the VM's `test-protocols` feature |
| `LOCALNET_E2E_PORT_OFFSET` | move the ports, counted from 37000. The default range is 27000 to 27032 |
| `LOCALNET_E2E_NATIVE_APP_BIN` | use this native application (`xian-replay`) instead of building one |

Give concurrent runs different port ranges, outside the host's dynamic TCP ports.

## Read the Results

Each run writes to `.artifacts/localnet-e2e/<run-id>/`. `summary.json` lists the
phases as `passed`, `skipped` or `failed`, with one JSON report per phase beside
it. Start with the first failed phase, then read the validator logs. Keep the
folder and the exact commits of all repositories as release evidence.

## What the Suites Check

**Core**

- all validators report the same chain ID, voting power, application roots and
  block results
- deployment, payments, rollback, fees and nonces, also after failed calls
- the chain keeps running when one of five validators is cut off, and stops when
  two are
- a validator recovers from a crash at each step of a commit
- the index catches up after a database outage and blocks pruning until then
- a new observer syncs from genesis and never signs
- validators change the fee split by vote
- the treasury enforces a seven-day delay on approved payouts and requires
  two of five validators to cancel one. The suite checks the waiting period
  and cancellation without advancing the clock to disbursement
- private payments, wallet recovery and rejection of a spent note, on a separate
  network

**Full** adds contract workloads, the DEX, validator governance, block limits,
checkpoint and snapshot restore, live pruning and the upgrade suite. The
IntentKit payment phase is optional.

### Upgrade Suite

Four validators run a test build with a second protocol and one runs the release
build. The suite cancels one [upgrade](/node/upgrading#protocol-upgrades),
schedules another and checks that a late cancellation is refused. The release
validator must stop before the activation height with exit status 86, and catch
up after it gets the test build. Release images never contain test protocols.

### IntentKit Payment Integration

This suite needs a sibling `xian-intentkit` checkout and the PostgreSQL client
library (libpq). It settles x402 payments in XIAN and in an XSC-0002 token
against a local seller. The IntentKit phase starts a separate five-validator
strict network. It creates a wallet through the agent setup code, reloads
its encrypted credentials, transfers 1.5 XIAN, then pays 0.001 XIAN through
the x402 tool. The test checks the order, settlement and balances across
validators. It needs no AI provider key.

```bash
make localnet-e2e LOCALNET_E2E_SUITE=intentkit-x402 LOCALNET_E2E_INTENTKIT_X402=1
```

### Packaged Validator Rehearsal

`make validator-e2e` builds the unsigned `xian-validator:local` image and runs a
standard and a private-payment network with five containers each. It checks
payments, votes, a full restart, catch-up after a forced stop and a snapshot
restore. Keep the ports 27200, 27203, 27206, 27209 and 27212 free.

To run the containers in Podman, first load an existing development image
with `docker image save xian-validator:local | podman load`. Then run
`make validator-e2e XIAN_CONTAINER_RUNTIME=podman`. The Podman rehearsal
uses the local image without rebuilding it. Use Docker for strict build and
manifest checks.

- `make validator-build` builds only the image.
- `make validator-operator` checks the handoff between `xian-cli`, `xian-deploy`
  and the image without starting a network.

See the [package guide](https://github.com/xian-technology/xian-stack/blob/main/docs/VALIDATOR_IMAGE.md)
for the layout of the home directory.

## In CI

| Event in `xian-stack` | Checks |
| --- | --- |
| Push to any branch | smoke |
| Pull request to `main` | smoke and core |
| Push to `main` | smoke, full and the validator image |
| Every day | full |
| Release tag `v*` | full and the validator image, before images are published |

To start a suite by hand, open **Actions → Localnet Safety → Run workflow**.

## Release Safety

A release uses the exact commits in `release-manifest.json`. Run its checks from
`xian-stack` with the same sibling checkouts:

```bash
cargo build --locked --release --manifest-path ../xian-abci/malachite-node/Cargo.toml
cargo test --locked --release --manifest-path ../xian-abci/malachite-node/Cargo.toml
XIAN_MALACHITE_E2E_NODE_BIN="$PWD/../xian-abci/malachite-node/target/release/xian-malachite" \
  uv run --locked pytest -q tests/test_malachite_localnet.py tests/test_malachite_signer_recovery.py
make localnet-e2e LOCALNET_E2E_SUITE=full \
  LOCALNET_E2E_NODE_BIN="$PWD/../xian-abci/malachite-node/target/release/xian-malachite"
```

Then verify the [deployment approval](/node/upgrading#independently-approve-a-deployment)
separately.
