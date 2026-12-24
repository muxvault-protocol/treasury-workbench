export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const url = new URL(request.url);
  const bucket = url.searchParams.get("bucket");
  const limit = Math.min(parseInt(url.searchParams.get("limit") ?? "50", 10), 200);
  const offset = parseInt(url.searchParams.get("offset") ?? "0", 10);

  let sql = "SELECT * FROM ledger_credits";
  const params: unknown[] = [];

  if (bucket) {
    sql += " WHERE bucket_type = $1";
    params.push(bucket);
  }

  sql += " ORDER BY ledger DESC, id DESC";
  sql += ` LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
  params.push(limit, offset);

  try {
    const res = await query(sql, params);
    return NextResponse.json({ credits: res.rows, count: res.rowCount });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
