import type { ReconciliationResult } from "@muxvault/sdk";
import { MuxVaultClient } from "@muxvault/sdk";
import { query } from "./db.js";

interface ReconcileConfig {
  rpcUrl: string;
  networkPassphrase: string;
  vaultContractId: string;
  tusdcContractId: string;
}

export async function runReconciliation(
  config: ReconcileConfig,
): Promise<ReconciliationResult> {
  const client = new MuxVaultClient({
    rpcUrl: config.rpcUrl,
    networkPassphrase: config.networkPassphrase,
    contractId: config.vaultContractId,
  });

  const onChainBalance = await client.getVaultSacBalance(config.tusdcContractId);

  const creditsRes = await query<{ total: string }>(
    "SELECT COALESCE(SUM(amount), 0) AS total FROM ledger_credits WHERE bucket_type = 'CUSTOMER'",
  );
  const customerCredits = BigInt(creditsRes.rows[0]?.total ?? "0");

  const suspenseRes = await query<{ total: string }>(
    "SELECT COALESCE(SUM(amount), 0) AS total FROM ledger_credits WHERE bucket_type IN ('SUSPENSE_UNMUXED', 'SUSPENSE_UNKNOWN_ID')",
  );
  const suspenseTotal = BigInt(suspenseRes.rows[0]?.total ?? "0");

  const outflowsRes = await query<{ total: string }>(
    "SELECT COALESCE(SUM(amount), 0) AS total FROM ledger_outflows",
  );
  const confirmedOutflows = BigInt(outflowsRes.rows[0]?.total ?? "0");

  const expectedBalance = customerCredits + suspenseTotal - confirmedOutflows;
  const delta = onChainBalance - expectedBalance;
  const healthy = delta === 0n;

  const result: ReconciliationResult = {
    on_chain_balance: onChainBalance.toString(),
    customer_credits: customerCredits.toString(),
    suspense_total: suspenseTotal.toString(),
    confirmed_outflows: confirmedOutflows.toString(),
    delta: delta.toString(),
    healthy,
    timestamp: Date.now(),
  };

  await query(
    `INSERT INTO reconciliation_runs
       (on_chain_balance, customer_credits, suspense_total, confirmed_outflows, delta, healthy)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      result.on_chain_balance,
      result.customer_credits,
      result.suspense_total,
      result.confirmed_outflows,
      result.delta,
      result.healthy,
    ],
  );

  return result;
}

export async function getLatestReconciliation(): Promise<ReconciliationResult | null> {
  const res = await query<{
    on_chain_balance: string;
    customer_credits: string;
    suspense_total: string;
    confirmed_outflows: string;
    delta: string;
    healthy: boolean;
    run_at: Date;
  }>(
    "SELECT * FROM reconciliation_runs ORDER BY run_at DESC LIMIT 1",
  );

  const row = res.rows[0];
  if (!row) return null;

  return {
    on_chain_balance: row.on_chain_balance,
    customer_credits: row.customer_credits,
    suspense_total: row.suspense_total,
    confirmed_outflows: row.confirmed_outflows,
    delta: row.delta,
    healthy: row.healthy,
    timestamp: row.run_at.getTime(),
  };
}
