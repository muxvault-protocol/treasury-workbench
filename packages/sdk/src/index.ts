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
} from "./types";

export {
  getVaultError,
  getAllVaultErrors,
  MuxVaultContractError,
  parseContractError,
} from "./errors";
export type { VaultErrorInfo } from "./errors";

export {
  validateSubAccountId,
  deriveMuxedContractAddress,
  decodeMuxedContractAddress,
  verifyMuxedRoundTrip,
  isMuxedContractAddress,
  isBaseContractAddress,
} from "./muxed";

export {
  addressToScVal,
  u64ToScVal,
  i128ToScVal,
  bytes32ToScVal,
  roleToScVal,
  operatorPolicyToScVal,
  proposalActionToScVal,
  derivePayoutIdHex,
} from "./xdr";

export {
  buildMuxedSacTransfer,
  submitSacTransfer,
  sendDirectCAddressTransfer,
} from "./sac";
export type { SacTransferParams } from "./sac";

export { MuxVaultClient } from "./client";
export type { MuxVaultClientConfig } from "./client";

export {
  buildSacDepositFilters,
  buildVaultOutflowFilters,
  parseSacDepositEvent,
  parseVaultOutflowEvent,
  parseHorizonContractCredited,
  fetchRpcEvents,
} from "./events";
