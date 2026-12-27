# System Requirements

## Supported Operator Hosts

- Linux on x86-64 or ARM64, the primary server platform
- macOS on Apple Silicon (M-series)

Local development runs native processes on supported hosts. The Linux
deployment uses Docker Compose.
Windows node operation is not supported. Availability of a compiler or SDK
package for another platform does not establish node support.

## Tooling

- Rust 1.98 or newer for the native workspace crates
- Docker with Compose v2 for Linux deployment and image validation
- `uv`
- Git

The Linux deployment controller also needs Cosign. The controller and
offline signing systems need the [release verification environment](/node/upgrading#verify-a-release).
These tools run outside the validator image.

## Python Versions

Use Python 3.14 for the CLI, node application, SDK, contract test client
and linter bindings. Run Ansible on Python 3.14 and install it on each
[managed host](/node/profiles) alongside the distribution's system Python.

The Python-hosted node also requires the matching native
`xian-tech-vm-core` build. Startup checks the available operations as well
as the policy revisions. If a required operation is missing, install the
matching build or redeploy the complete approved image. For local
development, rebuild the VM from the matching sibling checkout by running
`uv sync --locked --reinstall-package xian-tech-vm-core` in `xian-abci`.

## Local builds and images

On Linux or Apple Silicon macOS, run [native development validators](/node/malachite-localnet)
directly on the host. Docker is needed for container builds and the indexed
integration harness. For [Linux deployments](/node/installation#deploy-on-linux),
use the approved image for the host architecture and apply resource limits
to the containers.

## Recommended Validation

For integrated validation, install the [harness prerequisites](/node/localnet-e2e#run-the-harness) and run from the Stack checkout.

```bash
make validate
make localnet-e2e
```
