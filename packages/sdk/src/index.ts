export type {
  Role,
  VaultConfig,
  OperatorPolicy,
  SpendWindow,
  OutflowKind,
  PayoutRecord,
  ProposalAction,
  Proposal,
  ParsedSacDeposit,
  ParsedVaultOutflow,
  HorizonContractCredited,
  BucketType,
  ReconciliationResult,
} from "./types.js";

export {
  getVaultError,
  getAllVaultErrors,
  MuxVaultContractError,
  parseContractError,
} from "./errors.js";
export type { VaultErrorInfo } from "./errors.js";

export {
  validateSubAccountId,
  deriveMuxedContractAddress,
  decodeMuxedContractAddress,
  verifyMuxedRoundTrip,
  isMuxedContractAddress,
  isBaseContractAddress,
} from "./muxed.js";
