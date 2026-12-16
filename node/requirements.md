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

Package version support:

| Repo | Python |
|------|--------|
| `xian-cli` | `>=3.14,<3.15` |
| `xian-abci` | `>=3.14,<3.15` |
| `xian-contracting` | `>=3.14,<3.15` |
| `xian-linter` Python binding | `>=3.14,<3.15` |
| `xian-py` | `>=3.14,<3.15` |

Contract execution runs in the native VM. Python 3.14 is required for the
application, SDK, bindings and local test client.

## Runtime Notes by Platform

### Linux

Linux gives the cleanest runtime controls for memory and process limits,
especially with Docker or Podman plus system-level supervision.

### macOS

On Apple Silicon macOS, use the ARM64 node image through Docker Desktop.
Hard memory limits are enforced inside Docker's Linux VM rather than through
host-native process limits. This is the documented path for operator testing
on macOS.

## Recommended Validation

For integrated validation, install the [harness prerequisites](/node/localnet-e2e#run-the-harness) and run from the Stack checkout.

```bash
make validate
make localnet-e2e
```
