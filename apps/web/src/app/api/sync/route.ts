export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { syncEvents } from "@/lib/indexer";
import { getPublicEnv, getServerEnv } from "@/lib/env";

export async function POST(): Promise<NextResponse> {
  try {
    const pub = getPublicEnv();
    const srv = getServerEnv();

    const result = await syncEvents({
      rpcUrl: pub.NEXT_PUBLIC_STELLAR_RPC_URL,
      networkPassphrase: pub.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE,
      vaultContractId: pub.NEXT_PUBLIC_VAULT_CONTRACT_ID,
      tusdcContractId: pub.NEXT_PUBLIC_TUSDC_CONTRACT_ID,
      deployedLedger: srv.VAULT_DEPLOYED_LEDGER,
    });

    if (result.skipped) {
      return NextResponse.json({ status: "skipped", reason: "another sync is in progress" });
    }

    return NextResponse.json({
      status: "ok",
      depositsInserted: result.depositsInserted,
      outflowsInserted: result.outflowsInserted,
      lastLedger: result.lastLedger,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ status: "error", message }, { status: 500 });
  }
}
