<p align="center">
  <img src="assets/logo.svg" alt="MuxVault Treasury Workbench" width="400" />
</p>

<p align="center">
  <a href="https://github.com/muxvault-protocol/treasury-workbench/actions"><img src="https://github.com/muxvault-protocol/treasury-workbench/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT License" /></a>
</p>

# MuxVault Treasury Workbench

TypeScript SDK, serverless indexing/reconciliation backend, interactive CAP-84 architecture dashboard, and end-to-end Testnet verification harness for MuxVault Protocol.

## Two-Repo Architecture

| Repository | Purpose |
| :--- | :--- |
| [`vault-core`](https://github.com/muxvault-protocol/vault-core) | Soroban smart contract (Rust): pooled custody, M-of-N governance, operator policies, replay protection |
| **`treasury-workbench`** (this repo) | TypeScript SDK, off-chain indexer, reconciliation engine, interactive dashboard, Testnet demo harness |

## Trust Boundary

| Layer | Responsibility | Lives In |
| :--- | :--- | :--- |
| On-Chain (Stellar Testnet Protocol 30) | Pooled SAC custody, policy-guarded outflows, replay protection via unique `payout_id` | `vault-core` |
| Off-Chain (Vercel + Postgres) | Customer attribution via CAP-84 `W...` addresses, sub-ledger tracking, reconciliation | `treasury-workbench` |

Passive `W...` deposits credit the SAC to the vault's `C...` address. The vault contract is never invoked on deposit. There are no on-chain per-customer balances.

## Tech Stack

- **Runtime:** Node.js >= 22.12.0, pnpm 10.x
- **Stellar SDK:** `@stellar/stellar-sdk` 17.4.0 (Protocol 30)
- **Web:** Next.js 16.5.3, React 19, Tailwind CSS 4.x
- **Canvas:** `@xyflow/react` 13.1.0
- **Database:** PostgreSQL (Vercel Marketplace: Prisma Postgres or Neon free tier)
- **Hosting:** Vercel Hobby ($0)
- **CI:** GitHub Actions ($0)

## Quick Start (Testnet Only)

```bash
# Clone and install
git clone https://github.com/muxvault-protocol/treasury-workbench.git
cd treasury-workbench
pnpm install

# Configure environment
cp .env.example .env
# Edit .env with your deployed contract IDs from vault-core/scripts/bootstrap-testnet.sh

# Run migrations
pnpm tsx scripts/migrate.ts

# Start development server
pnpm --filter @muxvault/web dev

# Run SDK tests
pnpm --filter @muxvault/sdk test

# Run all tests
pnpm test
```

## Deployment (Vercel Hobby)

1. Connect this repository to Vercel.
2. Set the root directory to `apps/web`.
3. Add all `.env.example` variables to Vercel environment settings.
4. Add a Vercel Marketplace Postgres database (Prisma Postgres or Neon free tier).
5. Deploy. The daily cron (`0 3 * * *`) runs `/api/cron/reconcile` automatically.

## API Entrypoints

| Endpoint | Method | Purpose |
| :--- | :--- | :--- |
| `/api/health` | GET | Database connectivity check |
| `/api/sync` | POST | Sync RPC events to Postgres |
| `/api/cron/reconcile` | GET | Daily cron: sync + reconcile + TTL bump |
| `/api/ledger` | GET | Query ledger credits by bucket |
| `/api/sub-accounts` | GET/POST | List/register customer sub-accounts |
| `/api/vault` | GET | Live vault config, SAC balance, reconciliation |
| `/api/demo/deposit` | POST | Testnet-only: execute SAC deposit |
| `/api/demo/payout` | POST | Testnet-only: execute vault payout |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Security

See [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
