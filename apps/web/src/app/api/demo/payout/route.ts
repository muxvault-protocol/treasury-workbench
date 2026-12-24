export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { MuxVaultClient, derivePayoutIdHex, MuxVaultContractError } from "@muxvault/sdk";
import { getDemoOperatorKeypair, requireDemoEnabled } from "@/lib/demo-signer";
import { getPublicEnv } from "@/lib/env";
import { getLatestReconciliation } from "@/lib/reconcile";

const payoutSchema = z.object({
  destination: z.string().startsWith("G"),
  amount: z.string().regex(/^\d+$/).transform((v) => BigInt(v)),
  sub_account_id: z.string().regex(/^\d+$/),
  external_ref: z.string().min(1),
  force_on_drift: z.boolean().default(false),
});

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    requireDemoEnabled();

    const body = await request.json();
    const parsed = payoutSchema.parse(body);
    const pub = getPublicEnv();

    if (!parsed.force_on_drift) {
      const recon = await getLatestReconciliation();
      if (recon && !recon.healthy) {
        return NextResponse.json(
          { error: "Reconciliation DRIFT detected. Payouts halted until delta is resolved." },
          { status: 409 },
        );
      }
    }

    const operator = getDemoOperatorKeypair();
    const payoutIdHex = derivePayoutIdHex(
      "muxvault-demo",
      parsed.sub_account_id,
      parsed.external_ref,
    );

    const client = new MuxVaultClient({
      rpcUrl: pub.NEXT_PUBLIC_STELLAR_RPC_URL,
      networkPassphrase: pub.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE,
      contractId: pub.NEXT_PUBLIC_VAULT_CONTRACT_ID,
    });

    const result = await client.payout(
      operator,
      pub.NEXT_PUBLIC_TUSDC_CONTRACT_ID,
      parsed.destination,
      parsed.amount,
      BigInt(parsed.sub_account_id),
      payoutIdHex,
    );

    return NextResponse.json({
      status: "ok",
      hash: result.hash,
      ledger: result.ledger,
      payout_id: payoutIdHex,
    });
  } catch (err) {
    if (err instanceof MuxVaultContractError) {
      return NextResponse.json(
        {
          error: "contract_error",
          code: err.code,
          name: err.errorName,
          message: err.message,
        },
        { status: 422 },
      );
    }
    const message = err instanceof Error ? err.message : "Unknown error";
    const status = message.includes("disabled") || message.includes("Testnet") ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
