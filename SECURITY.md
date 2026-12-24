# Security Policy

## UNAUDITED SOFTWARE / TESTNET DEMO

This software is **unaudited** and provided for **educational and demonstration purposes only**. It is designed exclusively for use on Stellar Testnet with valueless test tokens.

**Do not use this software with real funds, on Stellar Mainnet, or in any production capacity.**

## Critical Warnings

- **Never reuse demo secrets** (`DEMO_OPERATOR_SECRET`, `DEMO_FUNDER_SECRET`) from `.env.example` or any public source.
- **Never enable `DEMO_SIGNING_ENABLED`** on a Mainnet deployment. The demo endpoints perform server-side signing with stored secret keys, which is appropriate only for Testnet demonstrations.
- **Never store real USDC issuer addresses** or Mainnet RPC endpoints in this application.
- **Never deploy this application** as a production financial service without a comprehensive security audit and regulatory review.

## Threat Model

### In Scope

- SQL injection via API endpoints (mitigated by parameterized queries)
- Server secret exposure to client bundles (mitigated by server-only env vars)
- Mainnet passphrase injection (mitigated by startup guard in `env.ts`)
- Muxed address confusion (mitigated by strict `C...`/`W...` validation)
- Replay attacks on payouts (mitigated by on-chain `payout_id` uniqueness)

### Out of Scope

- Smart contract vulnerabilities (see `vault-core/SECURITY.md`)
- Stellar network consensus attacks
- Database infrastructure security (delegated to Vercel Marketplace provider)
- DNS and TLS configuration (delegated to Vercel)

## Responsible Disclosure

If you discover a security vulnerability in this codebase, please report it responsibly:

1. **Do not** open a public issue.
2. Contact the maintainers privately via the repository's security advisory feature on GitHub.
3. Provide a clear description of the vulnerability and steps to reproduce.
4. Allow reasonable time for a fix before any public disclosure.
