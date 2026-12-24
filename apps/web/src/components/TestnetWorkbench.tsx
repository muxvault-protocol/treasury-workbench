"use client";

import { useState } from "react";
import { AlertTriangle } from "lucide-react";

interface TestnetWorkbenchProps {
  demoEnabled: boolean;
  vaultContractId: string;
  explorerUrl: string;
  onAction?: (action: string) => void;
}

interface ActionResult {
  status: string;
  hash?: string;
  error?: string;
  code?: number;
  name?: string;
  payout_id?: string;
  [key: string]: unknown;
}

export function TestnetWorkbench({
  demoEnabled,
  vaultContractId,
  explorerUrl,
  onAction,
}: TestnetWorkbenchProps) {
  const [loading, setLoading] = useState<string | null>(null);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [subAccountId, setSubAccountId] = useState("1001");
  const [depositAmount, setDepositAmount] = useState("10000000");
  const [payoutAmount, setPayoutAmount] = useState("5000000");
  const [payoutRef, setPayoutRef] = useState("INV-001");
  const [lastPayoutId, setLastPayoutId] = useState<string | null>(null);

  async function doAction(name: string, fn: () => Promise<ActionResult>) {
    setLoading(name);
    setResult(null);
    onAction?.(name);
    try {
      const res = await fn();
      setResult(res);
      if (res.payout_id) {
        setLastPayoutId(res.payout_id);
      }
    } catch (err) {
      setResult({
        status: "error",
        error: err instanceof Error ? err.message : "Unknown error",
      });
    } finally {
      setLoading(null);
    }
  }

  async function fetchJson(url: string, body?: Record<string, unknown>): Promise<ActionResult> {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    return (await res.json()) as ActionResult;
  }

  if (!demoEnabled) {
    return (
      <div className="rounded-lg border border-yellow-500/30 bg-yellow-500/5 px-4 py-3 flex items-center gap-3">
        <AlertTriangle className="w-5 h-5 text-yellow-500" />
        <span className="text-sm text-yellow-300">
          Demo signing is disabled. Set DEMO_SIGNING_ENABLED=true for Testnet operations.
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-orange-500/30 bg-orange-500/5 px-4 py-2 flex items-center gap-2">
        <AlertTriangle className="w-4 h-4 text-orange-400" />
        <span className="text-xs text-orange-300">
          TESTNET ONLY: All operations use valueless test tokens. Never use real secrets.
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* 1. Register Sub-Account */}
        <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-3">
          <div className="text-xs font-semibold text-slate-300 mb-2">1. Register Customer Sub-Account</div>
          <div className="flex gap-2 mb-2">
            <input
              type="text"
              value={subAccountId}
              onChange={(e) => setSubAccountId(e.target.value)}
              className="flex-1 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 font-mono"
              placeholder="Sub-Account ID (u64)"
            />
            <button
              onClick={() => setSubAccountId("9007199254740995")}
              className="text-xs px-2 py-1 rounded bg-slate-700 text-slate-300 hover:bg-slate-600"
            >
              {">2^53"}
            </button>
          </div>
          <button
            onClick={() =>
              doAction("register", () =>
                fetchJson("/api/sub-accounts", {
                  sub_account_id: subAccountId,
                  label: `Customer ${subAccountId}`,
                }),
              )
            }
            disabled={loading !== null}
            className="w-full text-xs px-3 py-1.5 rounded bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-50"
          >
            {loading === "register" ? "Registering..." : "Register & Derive W..."}
          </button>
        </div>

        {/* 2. W... Deposit */}
        <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-3">
          <div className="text-xs font-semibold text-slate-300 mb-2">2. Send Testnet W... Deposit</div>
          <input
            type="text"
            value={depositAmount}
            onChange={(e) => setDepositAmount(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 font-mono mb-2"
            placeholder="Amount (stroops)"
          />
          <button
            onClick={() =>
              doAction("muxed-deposit", async () => {
                const subRes = await fetchJson("/api/sub-accounts", {
                  sub_account_id: subAccountId,
                });
                const sa = subRes as unknown as { sub_account: { muxed_address: string } };
                const addr = sa.sub_account?.muxed_address;
                if (!addr) return { status: "error", error: "No muxed address" };
                const depositRes = await fetchJson("/api/demo/deposit", {
                  to: addr,
                  amount: depositAmount,
                });
                await fetchJson("/api/sync");
                return depositRes;
              })
            }
            disabled={loading !== null}
            className="w-full text-xs px-3 py-1.5 rounded bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-50"
          >
            {loading === "muxed-deposit" ? "Depositing..." : "Deposit via W... + Sync"}
          </button>
        </div>

        {/* 3. Unmuxed C... Deposit */}
        <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-3">
          <div className="text-xs font-semibold text-slate-300 mb-2">3. Send Unmuxed C... Deposit</div>
          <button
            onClick={() =>
              doAction("unmuxed-deposit", async () => {
                const res = await fetchJson("/api/demo/deposit", {
                  to: vaultContractId,
                  amount: depositAmount,
                });
                await fetchJson("/api/sync");
                return res;
              })
            }
            disabled={loading !== null}
            className="w-full text-xs px-3 py-1.5 rounded bg-yellow-600 text-white hover:bg-yellow-500 disabled:opacity-50"
          >
            {loading === "unmuxed-deposit" ? "Depositing..." : "Deposit to C... (Suspense)"}
          </button>
        </div>

        {/* 4. Authorized Payout */}
        <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-3">
          <div className="text-xs font-semibold text-slate-300 mb-2">4. Execute Policy-Controlled Payout</div>
          <div className="flex gap-2 mb-2">
            <input
              type="text"
              value={payoutAmount}
              onChange={(e) => setPayoutAmount(e.target.value)}
              className="flex-1 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 font-mono"
              placeholder="Amount (stroops)"
            />
            <input
              type="text"
              value={payoutRef}
              onChange={(e) => setPayoutRef(e.target.value)}
              className="flex-1 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 font-mono"
              placeholder="External Ref"
            />
          </div>
          <button
            onClick={() =>
              doAction("payout", () =>
                fetchJson("/api/demo/payout", {
                  destination: process.env["NEXT_PUBLIC_DEMO_ALLOWLISTED_RECIPIENT"] ?? "",
                  amount: payoutAmount,
                  sub_account_id: subAccountId,
                  external_ref: payoutRef,
                }),
              )
            }
            disabled={loading !== null}
            className="w-full text-xs px-3 py-1.5 rounded bg-green-600 text-white hover:bg-green-500 disabled:opacity-50"
          >
            {loading === "payout" ? "Executing..." : "Payout to R1 (Allowlisted)"}
          </button>
        </div>

        {/* 5. Replay Duplicate payout_id */}
        <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-3">
          <div className="text-xs font-semibold text-slate-300 mb-2">5. Replay Duplicate payout_id</div>
          <button
            onClick={() =>
              doAction("replay", () =>
                fetchJson("/api/demo/payout", {
                  destination: process.env["NEXT_PUBLIC_DEMO_ALLOWLISTED_RECIPIENT"] ?? "",
                  amount: payoutAmount,
                  sub_account_id: subAccountId,
                  external_ref: payoutRef,
                  force_on_drift: true,
                }),
              )
            }
            disabled={loading !== null || !lastPayoutId}
            className="w-full text-xs px-3 py-1.5 rounded bg-red-600 text-white hover:bg-red-500 disabled:opacity-50"
          >
            {loading === "replay" ? "Replaying..." : "Replay Last payout_id (#407)"}
          </button>
        </div>

        {/* 6. Trigger Policy Rejection */}
        <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-3">
          <div className="text-xs font-semibold text-slate-300 mb-2">6. Trigger Policy Rejection</div>
          <button
            onClick={() =>
              doAction("rejection", () =>
                fetchJson("/api/demo/payout", {
                  destination: process.env["NEXT_PUBLIC_DEMO_UNLISTED_RECIPIENT"] ?? "",
                  amount: payoutAmount,
                  sub_account_id: subAccountId,
                  external_ref: `reject-${Date.now()}`,
                  force_on_drift: true,
                }),
              )
            }
            disabled={loading !== null}
            className="w-full text-xs px-3 py-1.5 rounded bg-red-600 text-white hover:bg-red-500 disabled:opacity-50"
          >
            {loading === "rejection" ? "Triggering..." : "Payout to R2 (Unlisted #404)"}
          </button>
        </div>

        {/* 7. Sync & Reconcile */}
        <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-3 md:col-span-2">
          <div className="text-xs font-semibold text-slate-300 mb-2">7. Sync & Reconcile Now</div>
          <button
            onClick={() => doAction("sync", () => fetchJson("/api/sync"))}
            disabled={loading !== null}
            className="w-full text-xs px-3 py-1.5 rounded bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            {loading === "sync" ? "Syncing..." : "POST /api/sync"}
          </button>
        </div>
      </div>

      {/* Result display */}
      {result && (
        <div
          className={`rounded-lg border p-3 text-xs font-mono ${
            result.error || result.status === "error"
              ? "border-red-500/30 bg-red-500/5 text-red-300"
              : "border-green-500/30 bg-green-500/5 text-green-300"
          }`}
        >
          <pre className="whitespace-pre-wrap overflow-x-auto">
            {JSON.stringify(result, null, 2)}
          </pre>
          {result.hash && (
            <a
              href={`${explorerUrl}/tx/${result.hash}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-400 hover:text-blue-300 mt-2 inline-block"
            >
              View on Stellar Expert
            </a>
          )}
        </div>
      )}
    </div>
  );
}
