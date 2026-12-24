export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { syncEvents } from "@/lib/indexer";
import { runReconciliation } from "@/lib/reconcile";
import { getPublicEnv, getServerEnv } from "@/lib/env";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const srv = getServerEnv();
  const authHeader = request.headers.get("authorization");

  if (authHeader !== `Bearer ${srv.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const pub = getPublicEnv();

    const syncResult = await syncEvents({
      rpcUrl: pub.NEXT_PUBLIC_STELLAR_RPC_URL,
      networkPassphrase: pub.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE,
      vaultContractId: pub.NEXT_PUBLIC_VAULT_CONTRACT_ID,
      tusdcContractId: pub.NEXT_PUBLIC_TUSDC_CONTRACT_ID,
      deployedLedger: srv.VAULT_DEPLOYED_LEDGER,
    });

    const reconciliation = await runReconciliation({
      rpcUrl: pub.NEXT_PUBLIC_STELLAR_RPC_URL,
      networkPassphrase: pub.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE,
      vaultContractId: pub.NEXT_PUBLIC_VAULT_CONTRACT_ID,
      tusdcContractId: pub.NEXT_PUBLIC_TUSDC_CONTRACT_ID,
    });

    return NextResponse.json({
      status: "ok",
      sync: {
        depositsInserted: syncResult.depositsInserted,
        outflowsInserted: syncResult.outflowsInserted,
        lastLedger: syncResult.lastLedger,
      },
      reconciliation: {
        healthy: reconciliation.healthy,
        delta: reconciliation.delta,
        on_chain_balance: reconciliation.on_chain_balance,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ status: "error", message }, { status: 500 });
  }
}
