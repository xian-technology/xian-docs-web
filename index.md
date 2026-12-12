---
layout: home
title: Xian Documentation
description: Write and test Xian smart contracts in Python, run a local blockchain and connect your application.
---

<div class="xian-intro">
  <div>
    <p class="network-note">Local development</p>
    <h1>Smart contracts<br/>in <span>Python</span></h1>
    <p class="intro-text">Write a contract, test it in the Xian VM and deploy it to a local blockchain. There’s no public testnet or mainnet.</p>
    <div class="start-links">
      <a href="/getting-started/">Get started</a>
      <a href="/introduction/">What is Xian?</a>
    </div>
  </div>
  <div class="contract-preview">
    <div class="preview-title">con_counter.py</div>

```python
count = Variable(default_value=0)

@export
def increment() -> int:
    count.set(count.get() + 1)
    return count.get()
```

<div class="test-link">

[Test a counter locally →](/getting-started/first-contract)

</div>
  </div>
</div>

<div class="home-sections">
<section>
  <h2>Write contracts</h2>

- [Language rules](/smart-contracts/valid-code)
- [Contract structure](/smart-contracts/contract-structure)
- [Testing contracts](/smart-contracts/testing/)
- [Security checklist](/smart-contracts/security/audit-checklist)

</section>
<section>
  <h2>Connect an app</h2>

- [Python SDK](/tools/xian-py)
- [TypeScript SDK](/tools/xian-js)
- [Node RPC and APIs](/api/)
- [Wallets and tools](/tools/)

</section>
<section>
  <h2>Run a network</h2>

- [Start a localnet](/node/malachite-localnet)
- [Node configuration](/node/configuration)
- [Validator operations](/node/validator-operations-runbook)
- [Monitoring](/node/managing)

</section>
<section>
  <h2>Understand Xian</h2>

- [Core concepts](/concepts/)
- [Transaction lifecycle](/concepts/transaction-lifecycle)
- [Chi and fees](/concepts/chi)
- [Consensus and finality](/concepts/consensus)

</section>
<section>
  <h2>Try an example</h2>

- [Create a token](/tutorials/creating-a-token)
- [Build a dice game](/tutorials/dice-game)
- [Call another contract](/tutorials/multi-contract-dapp)
- [Explore products](/products/)

</section>
<section>
  <h2>Reference</h2>

- [Cheat sheet](/reference/cheat-sheet)
- [Chi cost table](/reference/chi-costs)
- [Error reference](/reference/errors)
- [Glossary](/reference/glossary)

</section>
</div>
