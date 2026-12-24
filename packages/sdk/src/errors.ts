export interface VaultErrorInfo {
  code: number;
  name: string;
  description: string;
}

const VAULT_ERRORS: Record<number, VaultErrorInfo> = {
  100: { code: 100, name: "EmptyAdmins", description: "Admin list must not be empty" },
  101: { code: 101, name: "TooManyAdmins", description: "Admin count exceeds maximum (10)" },
  102: { code: 102, name: "DuplicateAdmin", description: "Duplicate address in admin list" },
  103: { code: 103, name: "InvalidThreshold", description: "Threshold must be between 1 and admin count" },
  104: { code: 104, name: "InvalidProposalTtl", description: "Proposal TTL out of valid range" },
  105: { code: 105, name: "Unauthorized", description: "Caller is not authorized for this action" },
  106: { code: 106, name: "AlreadyAdmin", description: "Address is already an admin" },
  107: { code: 107, name: "NotAdmin", description: "Address is not an admin" },
  108: { code: 108, name: "ThresholdExceedsAdmins", description: "New threshold would exceed admin count" },
  109: { code: 109, name: "DuplicateInitialRole", description: "Duplicate address in initial role assignments" },
  200: { code: 200, name: "ProposalNotFound", description: "No proposal with the given ID" },
  201: { code: 201, name: "ProposalAlreadyExecuted", description: "Proposal has already been executed" },
  202: { code: 202, name: "ProposalExpired", description: "Proposal has expired" },
  203: { code: 203, name: "ProposalNotExpired", description: "Proposal has not yet expired (cannot prune)" },
  204: { code: 204, name: "AlreadyApproved", description: "Caller has already approved this proposal" },
  205: { code: 205, name: "InsufficientApprovals", description: "Not enough approvals to execute proposal" },
  300: { code: 300, name: "VaultPaused", description: "Vault is currently paused" },
  301: { code: 301, name: "AlreadyPaused", description: "Vault is already paused" },
  302: { code: 302, name: "NotPaused", description: "Vault is not paused" },
  400: { code: 400, name: "InvalidAmount", description: "Amount must be greater than zero" },
  401: { code: 401, name: "InvalidSubAccountId", description: "Sub-account ID must not be zero" },
  402: { code: 402, name: "InvalidPolicy", description: "Policy parameters are invalid" },
  403: { code: 403, name: "PolicyNotFound", description: "No policy found for operator and asset" },
  404: { code: 404, name: "DestinationNotAllowed", description: "Destination address is not allowlisted" },
  405: { code: 405, name: "ExceedsTxLimit", description: "Amount exceeds per-transaction limit" },
  406: { code: 406, name: "ExceedsWindowLimit", description: "Amount exceeds rolling window limit" },
  407: { code: 407, name: "DuplicatePayoutId", description: "Payout ID has already been used" },
  408: { code: 408, name: "PayoutNotFound", description: "No executed payout with the given ID" },
  409: { code: 409, name: "ArithmeticOverflow", description: "Arithmetic overflow in computation" },
};

export function getVaultError(code: number): VaultErrorInfo | undefined {
  return VAULT_ERRORS[code];
}

export function getAllVaultErrors(): VaultErrorInfo[] {
  return Object.values(VAULT_ERRORS);
}

export class MuxVaultContractError extends Error {
  public readonly code: number;
  public readonly errorName: string;

  constructor(code: number, name: string, rawMessage: string) {
    super(`MuxVault error #${code} (${name}): ${rawMessage}`);
    this.code = code;
    this.errorName = name;
  }
}

const CONTRACT_ERROR_REGEX = /Error\(Contract,\s*#(\d+)\)/;

export function parseContractError(errorString: string): MuxVaultContractError | null {
  const match = CONTRACT_ERROR_REGEX.exec(errorString);
  if (!match?.[1]) return null;
  const code = parseInt(match[1], 10);
  const info = getVaultError(code);
  if (!info) return null;
  return new MuxVaultContractError(code, info.name, errorString);
}
