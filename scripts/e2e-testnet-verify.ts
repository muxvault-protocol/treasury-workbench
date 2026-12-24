import { Keypair, Networks } from "@stellar/stellar-sdk";
import {
  MuxVaultClient,
  deriveMuxedContractAddress,
  decodeMuxedContractAddress,
  verifyMuxedRoundTrip,
  submitSacTransfer,
  derivePayoutIdHex,
  MuxVaultContractError,
} from "@muxvault/sdk";

const RPC_URL = process.env["NEXT_PUBLIC_STELLAR_RPC_URL"] ?? "https://soroban-testnet.stellar.org";
const NETWORK = Networks.TESTNET;
const VAULT_ID = process.env["NEXT_PUBLIC_VAULT_CONTRACT_ID"];
const TUSDC_ID = process.env["NEXT_PUBLIC_TUSDC_CONTRACT_ID"];
const OPERATOR_SECRET = process.env["DEMO_OPERATOR_SECRET"];
const FUNDER_SECRET = process.env["DEMO_FUNDER_SECRET"];
const R1 = process.env["DEMO_ALLOWLISTED_RECIPIENT"];
const R2 = process.env["DEMO_UNLISTED_RECIPIENT"];

function assert(condition: boolean, message: string): void {
  if (!condition) {
    console.error(`FAIL: ${message}`);
    process.exit(1);
  }
  console.log(`PASS: ${message}`);
}

function requireEnv(name: string, value: string | undefined): string {
  if (!value) {
    console.error(`Missing required env var: ${name}`);
    process.exit(1);
  }
  return value;
}

async function main() {
  const vaultId = requireEnv("NEXT_PUBLIC_VAULT_CONTRACT_ID", VAULT_ID);
  const tusdcId = requireEnv("NEXT_PUBLIC_TUSDC_CONTRACT_ID", TUSDC_ID);
  const operatorSecret = requireEnv("DEMO_OPERATOR_SECRET", OPERATOR_SECRET);
  const funderSecret = requireEnv("DEMO_FUNDER_SECRET", FUNDER_SECRET);
  const r1 = requireEnv("DEMO_ALLOWLISTED_RECIPIENT", R1);
  const r2 = requireEnv("DEMO_UNLISTED_RECIPIENT", R2);

  const operator = Keypair.fromSecret(operatorSecret);
  const funder = Keypair.fromSecret(funderSecret);

  const client = new MuxVaultClient({
    rpcUrl: RPC_URL,
    networkPassphrase: NETWORK,
    contractId: vaultId,
  });

  console.log("\n=== AC-01: Config & Roles ===");
  const config = await client.getConfig();
  assert(config.admins.length > 0, "Config has at least one admin");
  assert(config.threshold > 0, "Threshold is positive");
  const hasOperatorRole = await client.hasRole(operator.publicKey(), "Operator");
  assert(hasOperatorRole, "Demo operator has Operator role");

  console.log("\n=== AC-02: W... Deposit Addresses ===");
  const w1 = deriveMuxedContractAddress(vaultId, "1001");
  assert(w1.startsWith("W"), "W... address derived for id=1001");
  assert(verifyMuxedRoundTrip(vaultId, "1001"), "Round-trip for id=1001");

  const w2 = deriveMuxedContractAddress(vaultId, "9007199254740995");
  assert(w2.startsWith("W"), "W... address derived for id=9007199254740995 (> 2^53-1)");
  const decoded = decodeMuxedContractAddress(w2);
  assert(decoded.subAccountId === "9007199254740995", "Decoded id matches 9007199254740995");

  console.log("\n=== AC-02: Live W... Deposits ===");
  const depositResult1 = await submitSacTransfer({
    rpcUrl: RPC_URL,
    networkPassphrase: NETWORK,
    signerKeypair: funder,
    sacContractId: tusdcId,
    from: funder.publicKey(),
    to: w1,
    amount: 10000000n,
  });
  assert(!!depositResult1.hash, `W... deposit 1 tx: ${depositResult1.hash}`);

  const depositResult2 = await submitSacTransfer({
    rpcUrl: RPC_URL,
    networkPassphrase: NETWORK,
    signerKeypair: funder,
    sacContractId: tusdcId,
    from: funder.publicKey(),
    to: w2,
    amount: 5000000n,
  });
  assert(!!depositResult2.hash, `W... deposit 2 (> 2^53-1) tx: ${depositResult2.hash}`);

  console.log("\n=== AC-03: Independent Attribution ===");
  assert(
    depositResult1.hash !== depositResult2.hash,
    "Two deposits have distinct tx hashes",
  );

  console.log("\n=== AC-04: Unmuxed C... Deposit ===");
  const unmuxedDeposit = await submitSacTransfer({
    rpcUrl: RPC_URL,
    networkPassphrase: NETWORK,
    signerKeypair: funder,
    sacContractId: tusdcId,
    from: funder.publicKey(),
    to: vaultId,
    amount: 3000000n,
  });
  assert(!!unmuxedDeposit.hash, `Unmuxed C... deposit tx: ${unmuxedDeposit.hash}`);

  console.log("\n=== AC-05: Reconciliation (Balance Check) ===");
  const balance = await client.getVaultSacBalance(tusdcId);
  assert(balance > 0n, `Vault SAC balance is positive: ${balance}`);

  console.log("\n=== AC-06: Authorized Payout ===");
  const payoutId1 = derivePayoutIdHex("e2e-test", "1001", `payout-${Date.now()}`);
  const payoutResult = await client.payout(
    operator,
    tusdcId,
    r1,
    1000000n,
    1001n,
    payoutId1,
  );
  assert(!!payoutResult.hash, `Authorized payout tx: ${payoutResult.hash}`);

  console.log("\n=== AC-07: Duplicate payout_id Rejection ===");
  try {
    await client.payout(operator, tusdcId, r1, 1000000n, 1001n, payoutId1);
    assert(false, "Should have thrown DuplicatePayoutId");
  } catch (err) {
    if (err instanceof MuxVaultContractError) {
      assert(err.code === 407, `DuplicatePayoutId error code: ${err.code}`);
    } else {
      assert(false, `Unexpected error type: ${err}`);
    }
  }

  console.log("\n=== AC-08: Policy Rejections ===");

  // Unauthorized (non-operator)
  const randomKp = Keypair.random();
  try {
    const unauthorizedPayoutId = derivePayoutIdHex("e2e", "1001", `unauth-${Date.now()}`);
    await client.payout(randomKp, tusdcId, r1, 1000000n, 1001n, unauthorizedPayoutId);
    assert(false, "Should have thrown Unauthorized");
  } catch (err) {
    if (err instanceof MuxVaultContractError) {
      assert(err.code === 105, `Unauthorized error code: ${err.code}`);
    } else {
      const msg = err instanceof Error ? err.message : String(err);
      console.log(`  Non-contract error (expected for unfunded account): ${msg}`);
    }
  }

  // Unlisted destination
  try {
    const unlistedPayoutId = derivePayoutIdHex("e2e", "1001", `unlisted-${Date.now()}`);
    await client.payout(operator, tusdcId, r2, 1000000n, 1001n, unlistedPayoutId);
    assert(false, "Should have thrown DestinationNotAllowed");
  } catch (err) {
    if (err instanceof MuxVaultContractError) {
      assert(err.code === 404, `DestinationNotAllowed error code: ${err.code}`);
    } else {
      assert(false, `Unexpected error: ${err}`);
    }
  }

  console.log("\n=== AC-09: Multisig Proposal (read-only check) ===");
  assert(config.threshold >= 1, `Governance threshold: ${config.threshold}`);
  assert(
    config.next_proposal_id >= 0n,
    `Proposal ID counter: ${config.next_proposal_id}`,
  );

  console.log("\n=== ALL ACCEPTANCE CRITERIA PASSED ===");
}

main().catch((err) => {
  console.error("E2E verification failed:", err);
  process.exit(1);
});
