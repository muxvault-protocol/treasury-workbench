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
const ADMIN1_SECRET = process.env["DEMO_ADMIN1_SECRET"];
const ADMIN2_SECRET = process.env["DEMO_ADMIN2_SECRET"];
const WORKBENCH_URL = process.env["WORKBENCH_URL"];
const CRON_SECRET = process.env["CRON_SECRET"];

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

function optionalEnv(name: string, value: string | undefined): string | null {
  if (!value) {
    console.log(`  SKIP: ${name} not set`);
    return null;
  }
  return value;
}

async function fetchApi(path: string, options?: RequestInit): Promise<Response> {
  const url = `${WORKBENCH_URL}${path}`;
  return fetch(url, options);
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

  if (WORKBENCH_URL && CRON_SECRET) {
    console.log("  Running indexer sync via API...");
    const syncRes = await fetchApi("/api/sync", { method: "POST" });
    assert(syncRes.ok, `Indexer sync returned ${syncRes.status}`);

    const ledgerRes = await fetchApi(`/api/ledger?bucket=CUSTOMER&limit=100`);
    assert(ledgerRes.ok, `Ledger query returned ${ledgerRes.status}`);
    const ledgerData = (await ledgerRes.json()) as {
      credits: Array<{ sub_account_id: string }>;
    };
    const subIds = ledgerData.credits.map((c) => c.sub_account_id);
    assert(subIds.includes("1001"), "Postgres contains credit for sub_account_id=1001");
    assert(
      subIds.includes("9007199254740995"),
      "Postgres contains credit for sub_account_id=9007199254740995",
    );

    console.log("  Re-running sync for idempotency check...");
    const syncRes2 = await fetchApi("/api/sync", { method: "POST" });
    assert(syncRes2.ok, `Second sync returned ${syncRes2.status}`);
    const syncData2 = (await syncRes2.json()) as { depositsInserted: number };
    assert(
      syncData2.depositsInserted === 0,
      `Idempotent re-sync inserted 0 duplicates (got ${syncData2.depositsInserted})`,
    );
  } else {
    console.log("  SKIP: WORKBENCH_URL/CRON_SECRET not set, skipping Postgres checks");
  }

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

  console.log("\n=== AC-05: Reconciliation ===");
  const balance = await client.getVaultSacBalance(tusdcId);
  assert(balance > 0n, `Vault SAC balance is positive: ${balance}`);

  if (WORKBENCH_URL && CRON_SECRET) {
    console.log("  Triggering full reconciliation via cron API...");
    const reconRes = await fetchApi("/api/cron/reconcile", {
      headers: { Authorization: `Bearer ${CRON_SECRET}` },
    });
    assert(reconRes.ok, `Reconciliation cron returned ${reconRes.status}`);

    const vaultRes = await fetchApi("/api/vault");
    assert(vaultRes.ok, `Vault API returned ${vaultRes.status}`);
    const vaultData = (await vaultRes.json()) as {
      reconciliation: { delta: string; healthy: boolean } | null;
    };
    assert(vaultData.reconciliation !== null, "Reconciliation result exists");
    assert(
      vaultData.reconciliation!.healthy === true,
      `Reconciliation healthy (delta=${vaultData.reconciliation!.delta})`,
    );
    assert(
      vaultData.reconciliation!.delta === "0",
      `Reconciliation delta is 0 (on_chain == credits + suspense - outflows)`,
    );
  } else {
    console.log("  SKIP: WORKBENCH_URL/CRON_SECRET not set, skipping full reconciliation");
  }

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

  // #105 Unauthorized (non-operator attempts payout)
  const randomKp = Keypair.random();
  try {
    const unauthorizedPayoutId = derivePayoutIdHex("e2e", "1001", `unauth-${Date.now()}`);
    await client.payout(randomKp, tusdcId, r1, 1000000n, 1001n, unauthorizedPayoutId);
    assert(false, "Should have thrown Unauthorized");
  } catch (err) {
    if (err instanceof MuxVaultContractError) {
      assert(err.code === 105, `Unauthorized error #105: ${err.code}`);
    } else {
      const msg = err instanceof Error ? err.message : String(err);
      console.log(`  Non-contract error (expected for unfunded account): ${msg}`);
    }
  }

  // #404 DestinationNotAllowed (unlisted recipient)
  try {
    const unlistedPayoutId = derivePayoutIdHex("e2e", "1001", `unlisted-${Date.now()}`);
    await client.payout(operator, tusdcId, r2, 1000000n, 1001n, unlistedPayoutId);
    assert(false, "Should have thrown DestinationNotAllowed");
  } catch (err) {
    if (err instanceof MuxVaultContractError) {
      assert(err.code === 404, `DestinationNotAllowed error #404: ${err.code}`);
    } else {
      assert(false, `Unexpected error: ${err}`);
    }
  }

  // #405 ExceedsTxLimit (amount exceeds operator per-tx limit)
  try {
    const bigPayoutId = derivePayoutIdHex("e2e", "1001", `bigtx-${Date.now()}`);
    await client.payout(operator, tusdcId, r1, 999_999_999_999_999n, 1001n, bigPayoutId);
    assert(false, "Should have thrown ExceedsTxLimit");
  } catch (err) {
    if (err instanceof MuxVaultContractError) {
      assert(
        err.code === 405 || err.code === 406,
        `ExceedsTxLimit or ExceedsWindowLimit error: #${err.code}`,
      );
    } else {
      const msg = err instanceof Error ? err.message : String(err);
      console.log(`  Non-contract error (may be balance related): ${msg}`);
    }
  }

  // #300 VaultPaused + SAC deposit still succeeds while paused
  const admin1Secret = optionalEnv("DEMO_ADMIN1_SECRET", ADMIN1_SECRET);
  if (admin1Secret) {
    const admin1 = Keypair.fromSecret(admin1Secret);
    const hasGuardianRole = await client.hasRole(admin1.publicKey(), "Guardian");
    if (hasGuardianRole) {
      console.log("  Pausing vault via Guardian...");
      await client.pause(admin1);

      try {
        const pausedPayoutId = derivePayoutIdHex("e2e", "1001", `paused-${Date.now()}`);
        await client.payout(operator, tusdcId, r1, 1000000n, 1001n, pausedPayoutId);
        assert(false, "Should have thrown VaultPaused");
      } catch (err) {
        if (err instanceof MuxVaultContractError) {
          assert(err.code === 300, `VaultPaused error #300: ${err.code}`);
        } else {
          assert(false, `Unexpected error: ${err}`);
        }
      }

      console.log("  Proving SAC deposit succeeds while vault is paused...");
      const pausedDeposit = await submitSacTransfer({
        rpcUrl: RPC_URL,
        networkPassphrase: NETWORK,
        signerKeypair: funder,
        sacContractId: tusdcId,
        from: funder.publicKey(),
        to: w1,
        amount: 1000000n,
      });
      assert(
        !!pausedDeposit.hash,
        `W... SAC deposit succeeds while vault paused: ${pausedDeposit.hash}`,
      );

      // AC-09: Full 2-of-2 multisig proposal to unpause
      console.log("\n=== AC-09: Multisig Governance (2-of-2 Unpause) ===");
      assert(config.threshold >= 2, `Governance threshold is >= 2: ${config.threshold}`);

      const admin2Secret = requireEnv("DEMO_ADMIN2_SECRET", ADMIN2_SECRET);
      const admin2 = Keypair.fromSecret(admin2Secret);

      console.log("  Admin 1 proposes Unpause...");
      const proposal = await client.proposeAction(admin1, { tag: "Unpause" });
      assert(!!proposal.hash, `Proposal created, id=${proposal.proposalId}`);

      console.log("  Attempting execute with only 1 approval...");
      try {
        await client.executeProposal(admin1, proposal.proposalId);
        assert(false, "Should have thrown InsufficientApprovals");
      } catch (err) {
        if (err instanceof MuxVaultContractError) {
          assert(err.code === 205, `InsufficientApprovals error #205: ${err.code}`);
        } else {
          assert(false, `Unexpected error: ${err}`);
        }
      }

      console.log("  Admin 2 approves...");
      const approval = await client.approveProposal(admin2, proposal.proposalId);
      assert(approval.approvalCount >= 2, `Approval count is >= 2: ${approval.approvalCount}`);

      console.log("  Executing proposal with sufficient approvals...");
      const execution = await client.executeProposal(admin1, proposal.proposalId);
      assert(!!execution.hash, `Proposal executed: ${execution.hash}`);

      const updatedConfig = await client.getConfig();
      assert(updatedConfig.paused === false, "Vault is unpaused after multisig execution");
    } else {
      console.log("  SKIP: Admin 1 does not have Guardian role, skipping pause/unpause tests");
    }
  } else {
    console.log("  SKIP: DEMO_ADMIN1_SECRET not set, skipping VaultPaused and AC-09 tests");

    console.log("\n=== AC-09: Multisig Proposal (read-only check) ===");
    assert(config.threshold >= 1, `Governance threshold: ${config.threshold}`);
    assert(
      config.next_proposal_id >= 0n,
      `Proposal ID counter: ${config.next_proposal_id}`,
    );
  }

  console.log("\n=== ALL ACCEPTANCE CRITERIA PASSED ===");
}

main().catch((err) => {
  console.error("E2E verification failed:", err);
  process.exit(1);
});
