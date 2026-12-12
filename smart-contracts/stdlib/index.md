# Standard Library Overview

Xian does not expose the full Python standard library to contracts.

Instead, it injects a small deterministic runtime surface directly into the
contract environment.

## Available Runtime Modules

| Global | Use |
| --- | --- |
| [`datetime`](./datetime) | Parse deadlines and calculate durations |
| [`hashlib`](./hashlib) | Hash text or hexadecimal inputs |
| [`random`](./random) | Generate reproducible, publicly predictable values |
| [`importlib`](/smart-contracts/imports/dynamic-imports) | Resolve and inspect deployed contracts |
| [`crypto`](./crypto) | Verify signatures |
| [`decimal(value)`](/smart-contracts/numbers) | Construct a fixed-point value |

These are runtime-provided globals. They are not general-purpose Python imports.

The native private payment verifier is reserved for the genesis-bound pool. [Private XIAN payments](/concepts/private-xian)

Use `decimal(value)` for numeric construction. The standalone `sqrt`, `quantize`, `mul_div_floor` and `mul_div_ceil` helpers cover common financial arithmetic. See [Numbers, division and rounding](/smart-contracts/numbers).

## Design Goal

The standard library surface exists only where Xian can provide deterministic,
sandbox-safe behavior.
