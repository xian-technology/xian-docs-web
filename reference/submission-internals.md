# Contract Submission Internals

Contract deployment in Xian is an ordinary on-chain action routed through the
built-in `submission` contract.

## High-Level Flow

```mermaid
flowchart TD
  Client["Client prepares source and constructor arguments"]
  Submit["submission.submit_contract(...)"]
  Artifact{"Client supplied IR artifacts?"}
  Reject["Reject submission"]
  Compile["Normalize, lint, and compile canonical VM IR"]
  Execute["Run module body and constructor"]
  Store["Persist canonical source, VM IR, and metadata"]
  Event["Emit ContractDeployed"]

  Client --> Submit --> Artifact
  Artifact -->|"yes"| Reject
  Artifact -->|"no"| Compile --> Execute --> Store --> Event
```

## Source Submission

Submit `name` and `code` to `submission.submit_contract`. Pass optional
`constructor_args` as a dictionary. Set `owner` only if all calls should be
restricted to that [runtime owner](/smart-contracts/context#runtime-ownership).
Both `owner` and `change_owner`'s `new_owner` must be nonempty strings without
surrounding whitespace when assigning ownership. Omit `owner` or pass `None`
to deploy a public contract.
Use the [deployment example](/getting-started/deploying) for a public export.

Validators compile the source and reject client-supplied executable artifacts.
If compilation fails, inspect the diagnostic range in the submitted text.
Unexpected end of input points to the end of the source.

## Important Constraints

- [Contract names](/smart-contracts/#deployment-names) must be unused.
- Deploy imported contracts first.
- Check [compiler limits](/tools/linter#response-shape), including 128 KiB
  of source and 1 MiB of canonical IR.
- Factories call `submission.submit_contract`. Only `submission` can invoke
  `Contract.deploy`. Child deployment and its constructor roll back with a
  failing parent transaction.

## What Gets Stored

Every deployed contract stores metadata such as:

- `__source__`
- `__owner__`
- `__developer__`
- `__deployer__`
- `__initiator__`
- `__submitted__`

For execution artifacts:

- `__xian_ir_v1__` is the persisted VM IR for `xian_vm_v2`

`__source__` is the human-facing canonical source. It is normalized before
storage.

## Deployment Context

During child module-body execution and `@construct`, the child sees:

- `ctx.this = <child contract>`
- `ctx.caller = <immediate deployer>`
- `ctx.signer = <original external signer>`
- `ctx.owner = <final owner>`
- `ctx.entry = <outer transaction entrypoint>`
- `ctx.submission_name = <child contract>`

That is true for direct deployment and for factory-style child deployment.

## Metering Notes

Deployment is metered too. The cost is not only the final state writes.

Deployment accounting includes:

- submission analysis, source normalization, and VM compilation work:
  15,000,000 raw units (15,000 chi) plus 100 per submitted source byte,
  charged before the source is compiled, so a source that fails to compile
  pays for its compilation too
- stored source and VM IR size
- metadata writes
- constructor execution

## Changing metadata

The current developer can call `submission.change_developer` to transfer
future developer rewards **and** the authority to change the developer
again. Check that the intended recipient controls the account before
transferring that authority. Validation checks the account format only.

The new developer must satisfy the same account rules as
`currency.validate_account`. Use a nonempty string of at most 493 UTF-8
bytes without `:` or `.`. A 64-digit hexadecimal key must be lowercase
and have no surrounding whitespace. Named accounts such as `con_vault`
are also valid. The special developer `sys` redirects the developer share
to validators.

A rejected change leaves the previous developer and future reward
destination intact. Normal transaction fees still apply.

The current runtime owner can call
`submission.change_owner` to transfer authority. A contract deployed with
no runtime owner cannot acquire one through this call. Neither operation
changes the executable source or application-defined ownership variables.
