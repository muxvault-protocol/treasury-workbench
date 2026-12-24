"use client";

import { X } from "lucide-react";

interface NodeInspectorDrawerProps {
  nodeId: string;
  nodeData: Record<string, unknown>;
  onClose: () => void;
}

export function NodeInspectorDrawer({
  nodeId,
  nodeData,
  onClose,
}: NodeInspectorDrawerProps) {
  const stats = nodeData["stats"] as Record<string, string> | undefined;
  const badge = nodeData["badge"] as string | undefined;
  const label = nodeData["label"] as string;

  return (
    <div className="absolute top-0 right-0 h-full w-80 bg-slate-900/95 border-l border-slate-700 p-4 overflow-y-auto z-20 backdrop-blur-sm">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-slate-100">{label}</h3>
        <button
          onClick={onClose}
          className="p-1 rounded hover:bg-slate-700 text-slate-400 hover:text-slate-200"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="space-y-3">
        <div className="text-xs text-slate-500 font-mono">Node: {nodeId}</div>

        {badge && (
          <div className="text-xs text-blue-300/80 bg-blue-500/10 rounded px-2 py-1.5 border border-blue-500/20">
            {badge}
          </div>
        )}

        {stats && (
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-400 uppercase tracking-wide">
              Live Data
            </div>
            {Object.entries(stats).map(([key, value]) => (
              <div
                key={key}
                className="flex justify-between items-center py-1.5 px-2 rounded bg-slate-800/50 border border-slate-700/50"
              >
                <span className="text-xs text-slate-400">{key}</span>
                <span className="text-xs text-slate-200 font-mono">{value}</span>
              </div>
            ))}
          </div>
        )}

        {nodeId === "customers" && (
          <div className="text-xs text-slate-400 mt-4 space-y-2">
            <p>
              Each customer receives a unique W... address derived from the vault
              contract C... address and their u64 sub-account ID.
            </p>
            <p>
              Deposits to W... addresses are passive SAC credits. The vault
              contract is never invoked on deposit.
            </p>
          </div>
        )}

        {nodeId === "vault" && (
          <div className="text-xs text-slate-400 mt-4 space-y-2">
            <p>
              The vault contract enforces per-transaction limits, rolling window
              caps, allowlist restrictions, and replay protection via unique
              payout IDs.
            </p>
            <p>
              All funds are pooled under the single C... address. There are no
              on-chain per-customer balances.
            </p>
          </div>
        )}

        {nodeId === "reconciliation" && (
          <div className="text-xs text-slate-400 mt-4 space-y-2">
            <p>
              Reconciliation verifies: On-Chain SAC(C...) == Customer Credits +
              Suspense - Confirmed Outflows.
            </p>
            <p>
              Any non-zero delta triggers a DRIFT alert and halts demo payouts
              until resolved.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
