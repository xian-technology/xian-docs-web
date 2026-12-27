---
description: Check Xian's strict account policy, validator signatures, peer authentication, software approvals and recovery checkpoints.
---

# Post-quantum security

**Choose `strict` to test Xian's post-quantum protections.** It requires
two signatures for each spend, uses ML-DSA-65 for validator votes and
authenticates peer connections. The default development network uses
classical keys.

## What the network protects

| What you want to verify | What to check |
| --- | --- |
| Who can spend | Under [account policy v2](/concepts/account-security), both active signatures must verify, one Ed25519 and one ML-DSA-65. The separate recovery role also requires both algorithms to replace keys. |
| Who approved a block | [Validators](/concepts/consensus#validator-and-peer-keys) sign proposals and votes with dedicated ML-DSA-65 keys. A commit needs more than two thirds of the applicable voting power. |
| Who can connect | [Enrolled peers](/node/#fresh-malachite-network) authenticate each other with pinned ML-DSA-65 keys. TLS 1.3 combines X25519 and ML-KEM-768 for key agreement on consensus, synchronization and transaction relay connections. |
| Which software to run | The [deployment controller](/node/upgrading#independently-approve-a-deployment) checks release provenance, pinned digests and delegated SLH-DSA approvals. Starting an image directly bypasses that controller. |
| Which state to restore | [Replica bootstrap](/node/recovery-plans#malachite-replica-bootstrap) requires independent checkpoint commitments. Snapshot restore checks the archive, application root and certificates for the selected block and its successor. |

The two hybrid mechanisms serve different purposes. An attacker who could
forge an Ed25519 signature alone would still lack the second signature
needed for a strict spend. Hybrid key agreement protects traffic between
peers. Ordinary transfers remain visible on the ledger.

## Check your network

1. **Start locally.** Follow [strict localnet setup](/node/malachite-localnet#start-with-strict-account-authorization)
   in a fresh home. Select `strict` at initialization. The `matrict` profile
   adds an [experimental private pool](/concepts/private-xian) to the strict rules. The default
   `standard` localnet uses Ed25519 accounts and validators, Noise for
   consensus and plaintext relay on loopback.
2. **Check account authority.** Use a synchronized node you trust. Confirm the
   expected chain ID with the operators. Set `XIAN_NODE_URL` to the node's
   RPC URL. Compare the first line of output with the expected ID before
   relying on the policy.

   ```bash
   curl --fail --silent --show-error "$XIAN_NODE_URL/status" | python3 -c '
   import json, sys
   print(json.load(sys.stdin)["result"]["node_info"]["network"])
   '
   curl --fail --silent --show-error --get "$XIAN_NODE_URL/abci_query" \
     --data-urlencode 'path="/get/_accounts.policy"' | python3 -c '
   import base64, json, sys
   response = json.load(sys.stdin)["result"]["response"]
   if response["code"] != 0:
       sys.exit("Account policy query failed")
   value = base64.b64decode(response.get("value") or "", validate=True)
   if value in (b"", bytes(1)):
       sys.exit("No account policy found")
   print(json.dumps(json.loads(value), indent=2))
   '
   ```

   In the decoded [ABCI response](/api/#examples), look for
   `version` equal to `2`. Version 1 allows unregistered addresses to spend with
   Ed25519 alone, even after enrollment closes. A version 2 policy can also have
   `enrollment_open`. While it is `true`, addresses of the old network that genesis
   lists can [register new keys once](/concepts/move-old-xian). They can't
   spend before that. A missing policy or failed
   query cannot establish strict protection. Check the [account record](/concepts/account-security#create-enroll-and-recover)
   and epoch before signing.
3. **Check the deployment separately.** Verify the agreed genesis digest,
   validator keys, peer roster and release approval with the operators.
   The policy query reports account rules only. A successful `/ready`
   check tells you the node has a recent matching checkpoint.

## Old addresses

An old address has only an Ed25519 key. On a strict network this key can do one
thing: register the new keys, once, for an address that genesis lists. It
can't spend, approve or sign a permit. That one step still depends on
Ed25519. Somebody who can forge such a signature could take over a listed address
that has not upgraded, so upgrade early. The validators close
the upgrade one year after launch.

## Choose your next step

- **Wallet users** can create and back up a hybrid account in the
  [browser](/tools/xian-wallet-browser), [mobile](/tools/xian-wallet-mobile)
  or [CLI wallet](/tools/xian-wallet-cli#registered-hybrid-accounts).
  Keep the recovery credential and master offline. Theft of both active
  keys gives the thief spending authority.
- **Developers** can sign with [Python](/tools/xian-py) or
  [TypeScript](/tools/xian-js). Review [contract signature checks](/smart-contracts/stdlib/crypto)
  separately. Strict v2 disables Ed25519-only verification and BN254 proof
  verification in the VM. A custom authorizer, external bridge or custodian can have
  weaker rules than the chain.
- **Operators** can [join as a replica](/node/#fresh-malachite-network)
  before [applying for voting power](/node/validators). Protect RPC, signer
  access and backups separately from peer TLS. Rehearse key rotation,
  outage recovery and [capacity tests](/node/performance#strict-network-workloads)
  on independent hosts before relying on a deployment.

## What local testing establishes

Isolated validators have processed hybrid transfers, rejected an unenrolled
peer, maintained quorum during a peer outage and restored a certified
snapshot. These checks exercise the implementation on one host. They leave
independent-host performance, signer custody and the exact genesis and
release to be verified for each deployment.

## Standards and scope

[FIPS 204](https://csrc.nist.gov/pubs/fips/204/final) specifies ML-DSA and
[FIPS 205](https://csrc.nist.gov/pubs/fips/205/final) specifies SLH-DSA.
[RFC 10024](https://www.rfc-editor.org/rfc/rfc10024.html) defines the TLS
hybrid groups using [ML-KEM](https://csrc.nist.gov/pubs/fips/203/final).
These specifications describe the algorithms. They do not certify Xian's
implementation, a particular release or an operator's key custody.
