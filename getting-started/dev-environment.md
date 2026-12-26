# Development Environment

To write and test contracts, install the published package. To work on the
node, SDK or runtime, clone the repositories.

## Contract-Only Setup

Install [`uv`](https://docs.astral.sh/uv/). It downloads Python 3.14 when needed.

```bash
uv init --bare --python 3.14 my-contracts
cd my-contracts
uv add xian-tech-contracting
uv add --dev pytest
uv run --no-sync python -c 'from xian_compiler_core import compiler_version; print(compiler_version()["vm_profile"])'
```

Expect `xian_vm_v2`. The package includes the compiler, native VM and
`ContractingClient`. Continue with [your first contract](./first-contract)
to run tests without starting a network.

Prebuilt packages exist for macOS (Apple silicon and Intel), Linux x86-64 and
Windows x86-64. On Linux ARM64, `uv add` builds the compiler and VM from
source and needs Rust 1.98 or newer.

## Recommended Workspace

For node, SDK or runtime development, install Git and Rust 1.98 or newer as well.
Clone the repositories **beside** each other. Several packages resolve
dependencies by relative path.

```bash
git clone https://github.com/xian-technology/xian-contracting.git
uv sync --project xian-contracting --frozen --group dev
for repo in xian-cli xian-stack xian-abci xian-configs xian-py; do
  git clone "https://github.com/xian-technology/$repo.git"
done
uv sync --project xian-cli --frozen --group dev
uv sync --project xian-abci --frozen --group dev
uv sync --project xian-py --frozen
```

The `xian-contracting` checkout can also serve as the contract environment, for
example to test contracts against runtime changes that are not released yet.
Name the test file there: a bare `pytest` runs the checkout's own test suite.

Follow [Localnet](/node/malachite-localnet) to start native validators.
For a release rehearsal use the sibling commits pinned by the selected
[release manifest](/node/upgrading). Indexed integration tests also need
Docker and the prerequisites in [release validation](/node/localnet-e2e).

## Common Validation Loops

From the workspace root, run the checks for the component you are changing.

```bash
uv run --project xian-cli --no-sync xian --help
(cd xian-contracting && uv run --no-sync pytest -m "" tests/unit/test_compiler.py tests/unit/test_lmdb_store.py tests/integration/test_numeric_profile_conformance.py)
(cd xian-abci && uv run --no-sync pytest tests/abci_methods/test_query.py tests/abci_methods/test_finalize_block.py)
make -C xian-stack validate
```

`make -C xian-stack smoke` builds the native node and tests relay and
restart. `make -C xian-stack localnet-e2e` runs the five-validator harness
and retains its run artifacts. Keep generated keys and node homes private.
