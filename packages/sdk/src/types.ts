export type Role = "Operator" | "Guardian";

export interface VaultConfig {
  admins: string[];
  threshold: number;
  paused: boolean;
  proposal_ttl_secs: bigint;
  next_proposal_id: bigint;
  executed_payout_count: bigint;
}

export interface OperatorPolicy {
  per_tx_limit: bigint;
  window_limit: bigint;
  window_secs: bigint;
  require_allowlist: boolean;
}

export interface SpendWindow {
  window_start: bigint;
  spent_in_window: bigint;
}

export type OutflowKind = "Payout" | "Sweep";

export interface PayoutRecord {
  kind: OutflowKind;
  asset: string;
  operator: string;
  destination: string;
  amount: bigint;
  sub_account_id: bigint;
  executed_at: bigint;
}

export type ProposalAction =
  | { tag: "AddAdmin"; address: string }
  | { tag: "RemoveAdmin"; address: string }
  | { tag: "SetThreshold"; threshold: number }
  | { tag: "GrantRole"; address: string; role: Role }
  | { tag: "RevokeRole"; address: string; role: Role }
  | { tag: "SetPolicy"; operator: string; asset: string; policy: OperatorPolicy }
  | { tag: "RemovePolicy"; operator: string; asset: string }
  | { tag: "SetAllowlist"; asset: string; destination: string; allowed: boolean }
  | { tag: "Unpause" };

export interface Proposal {
  id: bigint;
  proposer: string;
  action: ProposalAction;
  approvals: string[];
  created_at: bigint;
  expires_at: bigint;
  executed: boolean;
}

export interface ParsedSacDeposit {
  tx_hash: string;
  ledger: number;
  event_index: number;
  op_index: number;
  amount: string;
  sub_account_id: string | null;
  timestamp: number;
}

export interface ParsedVaultOutflow {
  tx_hash: string;
  ledger: number;
  event_index: number;
  payout_id_hex: string;
  kind: OutflowKind;
  asset: string;
  operator: string;
  destination: string;
  amount: string;
  sub_account_id: string;
  timestamp: number;
}

export interface HorizonContractCredited {
  id: string;
  type: "contract_credited";
  contract: string;
  contract_muxed?: string;
  contract_muxed_id?: string;
  asset_type: string;
  asset_code?: string;
  asset_issuer?: string;
  amount: string;
}

export type BucketType = "CUSTOMER" | "SUSPENSE_UNMUXED" | "SUSPENSE_UNKNOWN_ID";

export interface ReconciliationResult {
  on_chain_balance: string;
  customer_credits: string;
  suspense_total: string;
  confirmed_outflows: string;
  delta: string;
  healthy: boolean;
  timestamp: number;
}
