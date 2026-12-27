import { defineConfig } from 'vitepress'

const getStartedSidebar = [
  {
    text: 'Overview',
    items: [
      { text: 'What is Xian?', link: '/introduction/' },
      { text: 'Why Python?', link: '/introduction/why-python' },
      { text: 'Architecture Overview', link: '/introduction/architecture-overview' },
      { text: 'Where to Run Your Code', link: '/introduction/comparison' }
    ]
  },
  {
    text: 'First Steps',
    items: [
      { text: 'Quickstart', link: '/getting-started/' },
      { text: 'Development Environment', link: '/getting-started/dev-environment' },
      { text: 'Your First Smart Contract', link: '/getting-started/first-contract' },
      { text: 'Deploying & Interacting', link: '/getting-started/deploying' }
    ]
  }
]

export default defineConfig({
  base: '/',
  srcExclude: ['README.md', 'AGENTS.md', '.meta/**', 'graphify-out/**'],
  vite: {
    build: {
      chunkSizeWarningLimit: 800
    }
  },
  markdown: {
    config(md) {
      const defaultFence = md.renderer.rules.fence
      md.renderer.rules.fence = (tokens, idx, options, env, self) => {
        const token = tokens[idx]
        const language = token.info.trim().split(/\s+/)[0]
        if (language === 'mermaid') {
          return `<MermaidDiagram code="${encodeURIComponent(token.content)}"></MermaidDiagram>\n`
        }
        if (defaultFence) {
          return defaultFence(tokens, idx, options, env, self)
        }
        return self.renderToken(tokens, idx, options)
      }
    }
  },
  head: [
    ['link', { rel: 'icon', type: 'image/png', href: '/favicon.png' }],
    ['style', {}, '.VPNav{background-color:var(--vp-c-bg,#fff)!important;transition:none!important}']
  ],
  title: 'Xian Documentation',
  description: 'Official Xian Technology documentation',
  themeConfig: {
    nav: [
      { text: 'Get Started', link: '/introduction/' },
      { text: 'Smart Contracts', link: '/smart-contracts/' },
      { text: 'Concepts', link: '/concepts/' },
      {
        text: 'Node & API',
        items: [
          { text: 'Node', link: '/node/' },
          { text: 'API', link: '/api/' }
        ]
      },
      {
        text: 'Tools',
        items: [
          { text: 'Tools & SDKs', link: '/tools/' },
          { text: 'Products', link: '/products/' }
        ]
      },
      {
        text: 'Guides',
        items: [
          { text: 'Tutorials', link: '/tutorials/' },
          { text: 'Reference', link: '/reference/' }
        ]
      }
    ],
    sidebar: {
      '/introduction/': getStartedSidebar,
      '/getting-started/': getStartedSidebar,
      '/smart-contracts/': [
        {
          text: 'Language Basics',
          items: [
            { text: 'Overview', link: '/smart-contracts/' },
            { text: 'Contract Structure', link: '/smart-contracts/contract-structure' },
            { text: 'Functions', link: '/smart-contracts/functions' },
            { text: 'Context Variables', link: '/smart-contracts/context' },
            { text: 'Events', link: '/smart-contracts/events' },
            { text: 'Valid Code & Restrictions', link: '/smart-contracts/valid-code' },
            { text: 'Numbers, Division & Rounding', link: '/smart-contracts/numbers' },
            { text: 'Value Methods', link: '/smart-contracts/value-methods' }
          ]
        },
        {
          text: 'Storage',
          items: [
            { text: 'Overview', link: '/smart-contracts/storage' },
            { text: 'Variables', link: '/smart-contracts/storage/variables' },
            { text: 'Hashes & Multihashes', link: '/smart-contracts/storage/hashes' },
            { text: 'Foreign Variables & Hashes', link: '/smart-contracts/storage/foreign' },
            { text: 'Encoding & Caveats', link: '/smart-contracts/storage/encoding' }
          ]
        },
        {
          text: 'Standard Library',
          items: [
            { text: 'Overview', link: '/smart-contracts/stdlib/' },
            { text: 'Crypto', link: '/smart-contracts/stdlib/crypto' },
            { text: 'Hashlib', link: '/smart-contracts/stdlib/hashlib' },
            { text: 'Random', link: '/smart-contracts/stdlib/random' },
            { text: 'Datetime', link: '/smart-contracts/stdlib/datetime' },
          ]
        },
        {
          text: 'Imports & Interfaces',
          items: [
            { text: 'Overview', link: '/smart-contracts/imports/' },
            { text: 'Importing Other Contracts', link: '/smart-contracts/imports/importing-contracts' },
            { text: 'Dynamic Imports', link: '/smart-contracts/imports/dynamic-imports' },
            { text: 'Interface Patterns', link: '/smart-contracts/imports/interface-patterns' }
          ]
        },
        {
          text: 'Contract Standards',
          items: [
            { text: 'Overview', link: '/smart-contracts/standards/' },
            { text: 'XSC-0001: Fungible Token', link: '/smart-contracts/standards/xsc-0001' },
            { text: 'XSC-0002: Account Permits', link: '/smart-contracts/standards/xsc-0002' },
            { text: 'XSC-0003: Streaming Token', link: '/smart-contracts/standards/xsc-0003' },
            { text: 'XSC-0004: Wrapped Token', link: '/smart-contracts/standards/xsc-0004' },
            { text: 'XSC-0005: Non-Fungible Token', link: '/smart-contracts/standards/xsc-0005' },
            { text: 'XSC-0006: Name Resolution', link: '/smart-contracts/standards/xsc-0006' }
          ]
        },
        {
          text: 'Reusable Contracts',
          items: [
            { text: 'Contract Library', link: '/smart-contracts/contract-library' },
            { text: 'Multi-Token Staking', link: '/smart-contracts/staking' }
          ]
        },
        {
          text: 'Testing',
          items: [
            { text: 'Overview', link: '/smart-contracts/testing/' },
            { text: 'Unit Testing', link: '/smart-contracts/testing/unit-testing' },
            { text: 'Return Values & Events', link: '/smart-contracts/testing/return-values' },
            { text: 'Measuring Chi Costs', link: '/smart-contracts/testing/chi-costs' },
            { text: 'Multi-Contract Testing', link: '/smart-contracts/testing/multi-contract' }
          ]
        },
        {
          text: 'Security',
          items: [
            { text: 'Overview', link: '/smart-contracts/security/' },
            { text: 'Access Control Patterns', link: '/smart-contracts/security/access-control' },
            { text: 'Common Pitfalls', link: '/smart-contracts/security/pitfalls' },
            { text: 'Upgradeability Patterns', link: '/smart-contracts/security/upgradeability' },
            { text: 'Audit Checklist', link: '/smart-contracts/security/audit-checklist' }
          ]
        }
      ],
      '/concepts/': [
        {
          text: 'Core Concepts',
          items: [
            { text: 'Overview', link: '/concepts/' },
            { text: 'The XIAN Token', link: '/concepts/xian-token' },
            { text: 'Network Governance', link: '/concepts/governance' },
            { text: 'Create an Account', link: '/concepts/create-account' },
            { text: 'Account Security', link: '/concepts/account-security' },
            { text: 'Post-Quantum Security', link: '/concepts/post-quantum-security' },
            { text: 'Move Your Old XIAN', link: '/concepts/move-old-xian' },
            { text: 'Stake Your XIAN', link: '/concepts/stake-xian' },
            { text: 'Transaction Lifecycle', link: '/concepts/transaction-lifecycle' },
            { text: 'Block Execution', link: '/concepts/block-execution' },
            { text: 'Consensus & Finality', link: '/concepts/consensus' },
            { text: 'Time & Block Policy', link: '/concepts/time-and-blocks' },
            { text: 'The Application Boundary', link: '/concepts/abci' },
            { text: 'The Xian VM', link: '/concepts/xian-vm' },
            { text: 'Private XIAN payments', link: '/concepts/private-xian' },
            { text: 'State Model', link: '/concepts/state-model' },
            { text: 'Chi & Metering', link: '/concepts/chi' },
            { text: 'Deterministic Execution', link: '/concepts/deterministic-execution' }
          ]
        }
      ],
      '/node/': [
        {
          text: 'Architecture',
          items: [
            { text: 'Overview', link: '/node/' },
            { text: 'Architecture', link: '/node/architecture' }
          ]
        },
        {
          text: 'Running a Node',
          items: [
            { text: 'System Requirements', link: '/node/requirements' },
            { text: 'Localnet', link: '/node/malachite-localnet' },
            { text: 'Installation & Deployment', link: '/node/installation' },
            { text: 'Configuration', link: '/node/configuration' },
            { text: 'Config Taxonomy', link: '/node/config-taxonomy' },
            { text: 'Runtime Features', link: '/node/runtime-features' },
            { text: 'Performance & Capacity', link: '/node/performance' },
            { text: 'Pruning & Retention', link: '/node/pruning' },
            { text: 'Local DEX Bootstrap', link: '/node/local-dex-bootstrap' },
            { text: 'Localnet & Release Validation', link: '/node/localnet-e2e' },
            { text: 'Protocol Governance & State Patches', link: '/node/protocol-governance' },
            { text: 'Governance Web Console', link: '/node/governance-web' },
            { text: 'Recovery Plans', link: '/node/recovery-plans' },
            { text: 'Node Profiles', link: '/node/profiles' },
            { text: 'Starting, Stopping & Monitoring', link: '/node/managing' },
            { text: 'Upgrading', link: '/node/upgrading' }
          ]
        },
        {
          text: 'Validators',
          items: [
            { text: 'Becoming a Validator', link: '/node/validators' },
            { text: 'Validator Operations Runbook', link: '/node/validator-operations-runbook' },
            { text: 'Validator Responsibilities', link: '/node/validator-responsibilities' },
            { text: 'Staking Mechanics', link: '/node/staking' }
          ]
        }
      ],
      '/api/': [
        {
          text: 'APIs & Interfaces',
          items: [
            { text: 'Overview', link: '/api/' },
            { text: 'REST API', link: '/api/rest' },
            { text: 'BDS Indexed Queries', link: '/api/bds' },
            { text: 'WebSocket Subscriptions', link: '/api/websockets' },
            { text: 'GraphQL (BDS)', link: '/api/graphql' },
            { text: 'Estimating Chi', link: '/api/dry-runs' }
          ]
        }
      ],
      '/tools/': [
        {
          text: 'SDKs & Tools',
          items: [
            { text: 'Overview', link: '/tools/' },
            { text: 'xian-cli', link: '/tools/xian-cli' },
            { text: 'xian-js', link: '/tools/xian-js' },
            { text: 'xian-wallet-browser', link: '/tools/xian-wallet-browser' },
            { text: 'xian-wallet-mobile', link: '/tools/xian-wallet-mobile' },
            { text: 'xian-wallet-cli', link: '/tools/xian-wallet-cli' },
            { text: 'Browser IDE', link: '/tools/ide' },
            { text: 'Playgrounds', link: '/tools/playground' },
            { text: 'WebAssembly VM', link: '/tools/vm' },
            { text: 'xian-py', link: '/tools/xian-py' },
            { text: 'NFT client', link: '/tools/nft-client' },
            { text: 'xian-intentkit', link: '/tools/xian-intentkit' },
            { text: 'xian-dex-automation', link: '/tools/xian-dex-automation' },
            { text: 'Xian Hub', link: '/tools/hub' },
            { text: 'Linter', link: '/tools/linter' },
            { text: 'MCP Server', link: '/tools/mcp-server' },
            { text: 'AI Resources', link: '/tools/ai-resources' }
          ]
        }
      ],
      '/products/': [
        {
          text: 'Products',
          items: [
            { text: 'Overview', link: '/products/' },
            { text: 'Nameservice', link: '/products/nameservice' },
            { text: 'Xian DEX', link: '/products/dex' },
            { text: 'Stable Protocol', link: '/products/stable-protocol' },
            { text: 'Xian NFT', link: '/products/nft' },
            { text: 'Xian DAO', link: '/products/dao' },
            { text: 'Solana Bridge', link: '/products/bridge' }
          ]
        }
      ],
      '/tutorials/': [
        {
          text: 'Tutorials & Cookbooks',
          items: [
            { text: 'Overview', link: '/tutorials/' },
            { text: 'Creating a Fungible Token', link: '/tutorials/creating-a-token' },
            { text: 'Building a Dice Game', link: '/tutorials/dice-game' },
            { text: 'Multi-Contract dApp', link: '/tutorials/multi-contract-dapp' },
            { text: 'Streaming Payments', link: '/tutorials/streaming-payments' }
          ]
        }
      ],
      '/reference/': [
        {
          text: 'Reference',
          items: [
            { text: 'Overview', link: '/reference/' },
            { text: 'System Contracts', link: '/reference/system-contracts' },
            { text: 'Network Parameters', link: '/reference/network-parameters' },
            { text: 'Cheat Sheet', link: '/reference/cheat-sheet' },
            { text: 'Submission Internals', link: '/reference/submission-internals' },
            { text: 'Chi Cost Table', link: '/reference/chi-costs' },
            { text: 'Error Reference', link: '/reference/errors' },
            { text: 'Glossary', link: '/reference/glossary' }
          ]
        }
      ]
    },
    search: { provider: 'local' },
    socialLinks: [
      { icon: 'github', link: 'https://github.com/xian-technology/xian-docs-web' }
    ]
  }
})
