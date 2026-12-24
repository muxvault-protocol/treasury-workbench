export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { MuxVaultClient } from "@muxvault/sdk";
import { getPublicEnv } from "@/lib/env";
import { getLatestReconciliation } from "@/lib/reconcile";
import { query } from "@/lib/db";

export async function GET(): Promise<NextResponse> {
  try {
    const pub = getPublicEnv();
    const client = new MuxVaultClient({
      rpcUrl: pub.NEXT_PUBLIC_STELLAR_RPC_URL,
      networkPassphrase: pub.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE,
      contractId: pub.NEXT_PUBLIC_VAULT_CONTRACT_ID,
    });

    const [config, sacBalance, reconciliation, checkpointRes] = await Promise.all([
      client.getConfig(),
      client.getVaultSacBalance(pub.NEXT_PUBLIC_TUSDC_CONTRACT_ID),
      getLatestReconciliation(),
      query<{ last_ledger_seq: number; updated_at: Date }>(
        "SELECT last_ledger_seq, updated_at FROM indexer_checkpoints WHERE id = 'default'",
      ),
    ]);

    const checkpoint = checkpointRes.rows[0];

    return NextResponse.json({
      config: {
        admins: config.admins,
        threshold: config.threshold,
        paused: config.paused,
        proposal_ttl_secs: config.proposal_ttl_secs.toString(),
        next_proposal_id: config.next_proposal_id.toString(),
        executed_payout_count: config.executed_payout_count.toString(),
      },
      sac_balance: sacBalance.toString(),
      reconciliation,
      indexer: checkpoint
        ? {
            last_ledger: checkpoint.last_ledger_seq,
            last_sync: checkpoint.updated_at.toISOString(),
          }
        : null,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
