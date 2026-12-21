# Crypto

The contract runtime exposes a small deterministic `crypto` module for signature verification and
account identifier validation.

## Available Functions

```python
crypto.verify_account(owner, msg, signature)
crypto.verify(vk, msg, signature)
crypto.verify_ml_dsa_65(vk, msg, signature)
crypto.key_is_valid(key)
```

## `crypto.verify_account(owner, msg, signature)`

Execution revision 22 verifies a contract proof against the active Ed25519
and ML-DSA-65 keys and epoch in the account registry. Pass a canonical
lowercase 64-hex account handle, a UTF-8 message up to 65,536 bytes and a
lowercase hex hybrid proof. Both signatures must verify. A missing registry,
unregistered owner, stale epoch or invalid proof returns `False`. Oversized
messages exceed the VM resource limit.

The proof binds the owner, the message and the contract that calls
`crypto.verify_account` (`ctx.this`), under its own signing role
`contract_proof`. A proof for one contract returns `False` in every other
contract, and a transaction signature never verifies as a contract proof.
Include the chain ID, purpose, all authorized terms, expiry and nonce in your
message. Check the deadline and consume the nonce in the same transaction. See the
[native permit example](/smart-contracts/standards/xsc-0002).

## `crypto.verify(...)`

::: warning Account policy applies
Under strict account policy v2, the VM returns `False` for Ed25519
verification even with a valid signature. On migration policy v1 it also
returns `False` for a registered owner. Input limits and metering apply
before this policy check. For actions by the transaction signer, use
[account authorization](/concepts/account-security) and check the
[calling context](/smart-contracts/context).
:::

`crypto.verify(vk, msg, signature)` returns `True` when:

- the committed policy permits Ed25519 verification for this key
- `vk` is a valid 32-byte Ed25519 public key encoded as hex
- `signature` is a valid Ed25519 signature in hex
- the signature matches the UTF-8 encoded `msg` string

If the key and signature decode cleanly but the signature does not verify, it
returns `False`. Malformed hex inputs or an invalid Ed25519 public-key shape
can raise before signature verification runs. `crypto.key_is_valid(...)` checks
the format of an account identifier. A string that passes this check can still
fail to decode as an Ed25519 point.

The message is limited to 1 MiB (1,048,576) UTF-8 bytes. The public-key and
signature strings are limited to 64 and 128 encoded UTF-8 bytes, respectively;
valid hexadecimal encodings have exactly these lengths. Oversized operands
raise a resource-limit error before decoding or signature verification.
These limits apply in the native runtime, including local V2 tests, even when
metering is disabled.

Native verification charges a fixed verification cost plus work proportional
to the message and encoded key/signature bytes. The runtime charges before
decoding or verification, including for malformed inputs within the limits.
See the [hash and crypto cost table](/reference/chi-costs#hashing-and-signatures).

For token approvals, use [XSC-0002](/smart-contracts/standards/xsc-0002).
The token verifies the registered account proof with `crypto.verify_account`.

## `crypto.verify_ml_dsa_65(...)`

The native VM verifies a pure FIPS 204 ML-DSA-65 signature with an empty
context. Pass the public key as 3,904 lowercase hex characters, the exact
UTF-8 message, and the signature as 6,618 lowercase hex characters. Different
message bytes or a malformed key or signature within the size limits return
`False`. A message over 1 MiB or an overlong key or signature raises a resource
limit error. Verification consumes chi before decoding.

This checks possession of the supplied key. The calling contract must bind the
key, account, network and requested operation to the signed message and enforce
its own replay policy. An account ID cannot be used as an ML-DSA public key.

## `crypto.key_is_valid(...)`

`crypto.key_is_valid(key)` is a lightweight shape check.

It returns `True` only when the provided string is exactly 64 lowercase
hexadecimal characters (`0-9a-f`). Uppercase or mixed-case spellings of a key
return `False`: they would be distinct account strings for the same key.

In native execution, a string with the wrong byte length returns `False`
without copying or scanning its contents. This predicate does not perform
Ed25519 verification.

To authorize an action for a [registered account](/concepts/account-security),
check its active keys and policy. The account identifier alone does not tell
you which keys currently control it.

## Design Guidance

- hash or serialize the exact message format before users sign it
- keep message construction deterministic
- use `crypto.key_is_valid(...)` for input validation, not for authorization
- remember that signature verification is public and deterministic; there is no
  private key handling inside the contract runtime

## Signature Acceptance

The VM and node admission reject small-order public keys and signature points,
invalid point encodings, and noncanonical signature scalars. A syntactically
valid key is not proof that a signature is valid. Use signatures produced from
randomly generated Ed25519 seeds.

Signature acceptance affects transaction admission and contract execution.
Changes to these rules require a coordinated validator release; follow the
[upgrade procedure](/node/upgrading) rather than mixing verification policies
across validators.
