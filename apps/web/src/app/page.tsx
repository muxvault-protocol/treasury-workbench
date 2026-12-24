export const dynamic = "force-dynamic";

import { ArchitectureCanvas } from "@/components/ArchitectureCanvas";
import { ReconciliationBanner } from "@/components/ReconciliationBanner";
import { SubLedgerTable } from "@/components/SubLedgerTable";
import { TestnetWorkbench } from "@/components/TestnetWorkbench";

const VAULT_CONTRACT_ID =
  process.env["NEXT_PUBLIC_VAULT_CONTRACT_ID"] ?? "C...REPLACE_AFTER_VAULT_DEPLOY";
const EXPLORER_URL =
  process.env["NEXT_PUBLIC_STELLAR_EXPLORER_URL"] ?? "https://stellar.expert/explorer/testnet";
const DEMO_ENABLED = process.env["DEMO_SIGNING_ENABLED"] === "true";

export default function HomePage() {
  return (
    <main className="min-h-screen p-6 max-w-7xl mx-auto space-y-8">
      <header className="text-center space-y-2">
        <h1 className="text-2xl font-bold text-slate-100">
          MuxVault Treasury Workbench
        </h1>
        <p className="text-sm text-slate-400">
          CAP-84 Architecture Dashboard | Stellar Testnet (Protocol 30)
        </p>
      </header>

      <section>
        <h2 className="text-lg font-semibold text-slate-200 mb-3">
          Interactive Architecture
        </h2>
        <ArchitectureCanvas />
      </section>

      <section>
        <h2 className="text-lg font-semibold text-slate-200 mb-3">
          Reconciliation Status
        </h2>
        <ReconciliationBanner result={null} />
      </section>

      <section>
        <h2 className="text-lg font-semibold text-slate-200 mb-3">
          Testnet Workbench
        </h2>
        <TestnetWorkbench
          demoEnabled={DEMO_ENABLED}
          vaultContractId={VAULT_CONTRACT_ID}
          explorerUrl={EXPLORER_URL}
        />
      </section>

      <section>
        <h2 className="text-lg font-semibold text-slate-200 mb-3">
          Sub-Ledger Credits
        </h2>
        <SubLedgerTable credits={[]} explorerUrl={EXPLORER_URL} />
      </section>
    </main>
  );
}
