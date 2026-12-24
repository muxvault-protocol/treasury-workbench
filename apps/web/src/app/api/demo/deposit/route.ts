export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { submitSacTransfer } from "@muxvault/sdk";
import { getDemoFunderKeypair, requireDemoEnabled } from "@/lib/demo-signer";
import { getPublicEnv } from "@/lib/env";

const depositSchema = z.object({
  to: z.string().min(1),
  amount: z.string().regex(/^\d+$/).transform((v) => BigInt(v)),
});

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    requireDemoEnabled();

    const body = await request.json();
    const parsed = depositSchema.parse(body);
    const pub = getPublicEnv();
    const funder = getDemoFunderKeypair();

    const result = await submitSacTransfer({
      rpcUrl: pub.NEXT_PUBLIC_STELLAR_RPC_URL,
      networkPassphrase: pub.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE,
      signerKeypair: funder,
      sacContractId: pub.NEXT_PUBLIC_TUSDC_CONTRACT_ID,
      from: funder.publicKey(),
      to: parsed.to,
      amount: parsed.amount,
    });

    return NextResponse.json({
      status: "ok",
      hash: result.hash,
      ledger: result.ledger,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    const status = message.includes("disabled") || message.includes("Testnet") ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
