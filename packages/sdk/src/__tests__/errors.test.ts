import { describe, it, expect } from "vitest";
import {
  getVaultError,
  getAllVaultErrors,
  parseContractError,
  MuxVaultContractError,
} from "../errors.js";

const EXPECTED_ERRORS: Array<[number, string]> = [
  [100, "EmptyAdmins"],
  [101, "TooManyAdmins"],
  [102, "DuplicateAdmin"],
  [103, "InvalidThreshold"],
  [104, "InvalidProposalTtl"],
  [105, "Unauthorized"],
  [106, "AlreadyAdmin"],
  [107, "NotAdmin"],
  [108, "ThresholdExceedsAdmins"],
  [109, "DuplicateInitialRole"],
  [200, "ProposalNotFound"],
  [201, "ProposalAlreadyExecuted"],
  [202, "ProposalExpired"],
  [203, "ProposalNotExpired"],
  [204, "AlreadyApproved"],
  [205, "InsufficientApprovals"],
  [300, "VaultPaused"],
  [301, "AlreadyPaused"],
  [302, "NotPaused"],
  [400, "InvalidAmount"],
  [401, "InvalidSubAccountId"],
  [402, "InvalidPolicy"],
  [403, "PolicyNotFound"],
  [404, "DestinationNotAllowed"],
  [405, "ExceedsTxLimit"],
  [406, "ExceedsWindowLimit"],
  [407, "DuplicatePayoutId"],
  [408, "PayoutNotFound"],
  [409, "ArithmeticOverflow"],
];

describe("VaultError map completeness", () => {
  it("contains exactly 29 error codes matching vault-core", () => {
    const all = getAllVaultErrors();
    expect(all).toHaveLength(29);
  });

  it.each(EXPECTED_ERRORS)(
    "code %i resolves to %s",
    (code, name) => {
      const info = getVaultError(code);
      expect(info).toBeDefined();
      expect(info!.code).toBe(code);
      expect(info!.name).toBe(name);
      expect(info!.description.length).toBeGreaterThan(0);
    },
  );

  it("returns undefined for unmapped codes", () => {
    expect(getVaultError(0)).toBeUndefined();
    expect(getVaultError(110)).toBeUndefined();
    expect(getVaultError(999)).toBeUndefined();
  });
});

describe("parseContractError", () => {
  it("parses Error(Contract, #NNN) format", () => {
    const err = parseContractError("Error(Contract, #407)");
    expect(err).toBeInstanceOf(MuxVaultContractError);
    expect(err!.code).toBe(407);
    expect(err!.errorName).toBe("DuplicatePayoutId");
  });

  it("parses with varying whitespace", () => {
    const err = parseContractError("Error(Contract,#300)");
    expect(err).toBeInstanceOf(MuxVaultContractError);
    expect(err!.code).toBe(300);
  });

  it("returns null for non-matching strings", () => {
    expect(parseContractError("some random error")).toBeNull();
  });

  it("returns null for unmapped contract error codes", () => {
    expect(parseContractError("Error(Contract, #999)")).toBeNull();
  });
});
