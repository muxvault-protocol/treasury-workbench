"use client";

interface LedgerCredit {
  id: number;
  tx_hash: string;
  ledger: number;
  amount: string;
  sub_account_id: string | null;
  bucket_type: string;
  created_at: string;
}

interface SubLedgerTableProps {
  credits: LedgerCredit[];
  explorerUrl: string;
}

export function SubLedgerTable({ credits, explorerUrl }: SubLedgerTableProps) {
  if (credits.length === 0) {
    return (
      <div className="text-sm text-slate-400 text-center py-8">
        No ledger credits recorded yet.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-slate-700 text-slate-400">
            <th className="text-left py-2 px-3">Ledger</th>
            <th className="text-left py-2 px-3">Tx Hash</th>
            <th className="text-right py-2 px-3">Amount (stroops)</th>
            <th className="text-left py-2 px-3">Sub-Account ID</th>
            <th className="text-left py-2 px-3">Bucket</th>
            <th className="text-left py-2 px-3">Time</th>
          </tr>
        </thead>
        <tbody>
          {credits.map((c) => (
            <tr
              key={c.id}
              className="border-b border-slate-800 hover:bg-slate-800/50"
            >
              <td className="py-2 px-3 font-mono text-slate-300">{c.ledger}</td>
              <td className="py-2 px-3">
                <a
                  href={`${explorerUrl}/tx/${c.tx_hash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-400 hover:text-blue-300 font-mono"
                >
                  {c.tx_hash.slice(0, 12)}...
                </a>
              </td>
              <td className="py-2 px-3 text-right font-mono text-slate-200">
                {c.amount}
              </td>
              <td className="py-2 px-3 font-mono text-slate-300">
                {c.sub_account_id ?? "-"}
              </td>
              <td className="py-2 px-3">
                <span
                  className={`px-1.5 py-0.5 rounded text-xs ${
                    c.bucket_type === "CUSTOMER"
                      ? "bg-green-500/10 text-green-400"
                      : c.bucket_type === "SUSPENSE_UNMUXED"
                        ? "bg-yellow-500/10 text-yellow-400"
                        : "bg-red-500/10 text-red-400"
                  }`}
                >
                  {c.bucket_type}
                </span>
              </td>
              <td className="py-2 px-3 text-slate-400">
                {new Date(c.created_at).toLocaleString()}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
