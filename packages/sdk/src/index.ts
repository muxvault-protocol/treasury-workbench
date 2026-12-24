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

export {
  addressToScVal,
  u64ToScVal,
  i128ToScVal,
  bytes32ToScVal,
  roleToScVal,
  operatorPolicyToScVal,
  proposalActionToScVal,
  derivePayoutIdHex,
} from "./xdr.js";

export {
  buildMuxedSacTransfer,
  submitSacTransfer,
  sendDirectCAddressTransfer,
} from "./sac.js";
export type { SacTransferParams } from "./sac.js";

export { MuxVaultClient } from "./client.js";
export type { MuxVaultClientConfig } from "./client.js";

export {
  buildSacDepositFilters,
  buildVaultOutflowFilters,
  parseSacDepositEvent,
  parseVaultOutflowEvent,
  parseHorizonContractCredited,
  fetchRpcEvents,
} from "./events.js";
