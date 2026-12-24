"use client";

import { ShieldCheck, AlertTriangle } from "lucide-react";
import type { ReconciliationResult } from "@muxvault/sdk";

interface ReconciliationBannerProps {
  result: ReconciliationResult | null;
}

export function ReconciliationBanner({ result }: ReconciliationBannerProps) {
  if (!result) {
    return (
      <div className="rounded-lg border border-slate-700 bg-slate-800/50 px-4 py-3 flex items-center gap-3">
        <span className="text-slate-400 text-sm">
          No reconciliation data yet. Run sync to begin.
        </span>
      </div>
    );
  }

  const isHealthy = result.healthy;
  const borderColor = isHealthy ? "border-green-500/30" : "border-red-500/30";
  const bgColor = isHealthy ? "bg-green-500/5" : "bg-red-500/5";

  return (
    <div
      className={`rounded-lg border ${borderColor} ${bgColor} px-4 py-3 flex items-center justify-between`}
    >
      <div className="flex items-center gap-3">
        {isHealthy ? (
          <ShieldCheck className="w-5 h-5 text-green-500" />
        ) : (
          <AlertTriangle className="w-5 h-5 text-red-500" />
        )}
        <div>
          <div
            className={`text-sm font-semibold ${isHealthy ? "text-green-400" : "text-red-400"}`}
          >
            {isHealthy ? "HEALTHY (DELTA = 0)" : `DRIFT DETECTED (DELTA = ${result.delta})`}
          </div>
          <div className="text-xs text-slate-400">
            On-Chain: {result.on_chain_balance} | Credits: {result.customer_credits} |
            Suspense: {result.suspense_total} | Outflows: {result.confirmed_outflows}
          </div>
        </div>
      </div>
      <div className="text-xs text-slate-500">
        {new Date(result.timestamp).toLocaleString()}
      </div>
    </div>
  );
}
