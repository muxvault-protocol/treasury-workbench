# Contributing to MuxVault Treasury Workbench

## Local Setup

```bash
# Prerequisites
node --version  # >= 22.12.0
pnpm --version  # 10.x

# Install dependencies
pnpm install

# Copy environment template
cp .env.example .env

# Run database migrations (requires DATABASE_URL)
pnpm tsx scripts/migrate.ts
```

## Verification Commands

```bash
# Type checking
pnpm typecheck

# Linting
pnpm lint

# Unit tests
pnpm test

# Build web app
pnpm --filter @muxvault/web build
```

## Branch and PR Workflow

1. Create a feature branch from `main`.
2. Make your changes in small, focused commits.
3. Run `pnpm typecheck`, `pnpm lint`, and `pnpm test` before pushing.
4. Open a pull request against `main`.

## Commit Conventions

Use conventional commit format:

```
type(scope): description
```

Types: `feat`, `fix`, `chore`, `test`, `ci`, `docs`, `refactor`.

Scopes: `sdk`, `web`, `api`, `ui`, `db`, `indexer`, `e2e`, `monorepo`.

## Code Standards

- **TypeScript:** `strict: true`, `noUncheckedIndexedAccess: true`, zero `any` types.
- **BigInt safety:** Never use `Number()` or `parseInt()` on `sub_account_id` or stroop amounts.
- **SQL safety:** Parameterized queries only (`$1, $2`). Never interpolate.
- **React:** `"use client"` only on interactive components. Never expose server secrets to client bundles.
- **Testnet only:** Never include Mainnet passphrases, real USDC issuers, or paid RPC endpoints.

## Testing

- SDK: `pnpm --filter @muxvault/sdk test`
- Web: `pnpm --filter @muxvault/web test`
- E2E (requires deployed Testnet contract): `pnpm tsx scripts/e2e-testnet-verify.ts`
