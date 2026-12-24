export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";
import { deriveMuxedContractAddress, validateSubAccountId } from "@muxvault/sdk";
import { getPublicEnv } from "@/lib/env";

const createSchema = z.object({
  sub_account_id: z.string().min(1),
  label: z.string().default(""),
});

export async function GET(): Promise<NextResponse> {
  try {
    const res = await query(
      "SELECT * FROM sub_accounts ORDER BY created_at DESC",
    );
    return NextResponse.json({ sub_accounts: res.rows });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json();
    const parsed = createSchema.parse(body);

    validateSubAccountId(parsed.sub_account_id);

    const pub = getPublicEnv();
    const muxedAddress = deriveMuxedContractAddress(
      pub.NEXT_PUBLIC_VAULT_CONTRACT_ID,
      parsed.sub_account_id,
    );

    const res = await query(
      `INSERT INTO sub_accounts (sub_account_id, label, muxed_address)
       VALUES ($1, $2, $3)
       ON CONFLICT (sub_account_id) DO UPDATE SET label = $2
       RETURNING *`,
      [parsed.sub_account_id, parsed.label, muxedAddress],
    );

    return NextResponse.json({ sub_account: res.rows[0] }, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.errors }, { status: 400 });
    }
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
