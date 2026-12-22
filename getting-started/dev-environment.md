# Development Environment

Install Python 3.14, `uv`, Git and Rust 1.98 or newer. Use the same
`xian-contracting` checkout for local tests and SDK development.

## Contract-Only Setup

Run these commands in a directory where you want to keep the repositories.

```bash
git clone https://github.com/xian-technology/xian-contracting.git
cd xian-contracting
uv sync --frozen --group dev
uv run --no-sync python -c 'from xian_compiler_core import compiler_version; print(compiler_version()["vm_profile"])'
```

Expect `xian_vm_v2`. The checkout includes the compiler, native VM and
`ContractingClient`. Continue with [your first contract](./first-contract)
to run tests without starting a network.

## Recommended Workspace

For node development, clone the other repositories **beside**
`xian-contracting`. Several packages resolve dependencies by relative path.

```bash
cd ..
for repo in xian-cli xian-stack xian-abci xian-configs xian-py; do
  git clone "https://github.com/xian-technology/$repo.git"
done
uv sync --project xian-cli --frozen --group dev
uv sync --project xian-abci --frozen --group dev
uv sync --project xian-py --frozen
```

Follow [Localnet](/node/malachite-localnet) to start native validators.
For a release rehearsal use the sibling commits pinned by the selected
[release manifest](/node/upgrading). Indexed integration tests also need
Docker and the prerequisites in [release validation](/node/localnet-e2e).

## Common Validation Loops

From the workspace root, run the checks for the component you are changing.

```bash
uv run --project xian-cli --no-sync xian --help
(cd xian-contracting && uv run --no-sync pytest tests/unit/test_compiler.py tests/unit/test_lmdb_store.py tests/integration/test_numeric_profile_conformance.py)
(cd xian-abci && uv run --no-sync pytest tests/abci_methods/test_query.py tests/abci_methods/test_finalize_block.py)
make -C xian-stack validate
```

`make -C xian-stack smoke` builds the native node and tests relay and
restart. `make -C xian-stack localnet-e2e` runs the five-validator harness
and retains its run artifacts. Keep generated keys and node homes private.
