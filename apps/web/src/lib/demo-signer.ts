import { Keypair } from "@stellar/stellar-sdk";
import { getServerEnv, isDemoEnabled, isTestnet } from "./env.js";

export function requireDemoEnabled(): void {
  if (!isDemoEnabled()) {
    throw new Error("Demo signing is disabled (DEMO_SIGNING_ENABLED !== 'true')");
  }
  if (!isTestnet()) {
    throw new Error("Demo signing is only available on Stellar Testnet");
  }
}

export function getDemoOperatorKeypair(): typeof Keypair.prototype {
  requireDemoEnabled();
  const secret = getServerEnv().DEMO_OPERATOR_SECRET;
  if (!secret) {
    throw new Error("DEMO_OPERATOR_SECRET is not configured");
  }
  return Keypair.fromSecret(secret);
}

export function getDemoFunderKeypair(): typeof Keypair.prototype {
  requireDemoEnabled();
  const secret = getServerEnv().DEMO_FUNDER_SECRET;
  if (!secret) {
    throw new Error("DEMO_FUNDER_SECRET is not configured");
  }
  return Keypair.fromSecret(secret);
}
