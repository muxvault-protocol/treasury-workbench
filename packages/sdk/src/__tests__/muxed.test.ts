import { describe, it, expect } from "vitest";
import {
  validateSubAccountId,
  deriveMuxedContractAddress,
  decodeMuxedContractAddress,
  verifyMuxedRoundTrip,
  isMuxedContractAddress,
  isBaseContractAddress,
} from "../muxed.js";

const TEST_CONTRACT_ID = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";

describe("validateSubAccountId", () => {
  it("accepts valid u64 decimal strings", () => {
    expect(validateSubAccountId("1")).toBe(1n);
    expect(validateSubAccountId("1001")).toBe(1001n);
    expect(validateSubAccountId("18446744073709551615")).toBe(18446744073709551615n);
  });

  it("accepts IDs greater than 2^53-1 (Number.MAX_SAFE_INTEGER)", () => {
    expect(validateSubAccountId("9007199254740995")).toBe(9007199254740995n);
  });

  it("rejects zero", () => {
    expect(() => validateSubAccountId("0")).toThrow("must not be zero");
  });

  it("rejects leading zeros", () => {
    expect(() => validateSubAccountId("01")).toThrow("leading zeros");
  });

  it("rejects non-digits", () => {
    expect(() => validateSubAccountId("abc")).toThrow("only digits");
    expect(() => validateSubAccountId("-1")).toThrow("only digits");
    expect(() => validateSubAccountId("1.5")).toThrow("only digits");
  });

  it("rejects values exceeding u64 max", () => {
    expect(() => validateSubAccountId("18446744073709551616")).toThrow("exceeds u64 max");
  });

  it("rejects empty string", () => {
    expect(() => validateSubAccountId("")).toThrow("only digits");
  });
});

describe("deriveMuxedContractAddress", () => {
  it("produces a valid W... address", () => {
    const w = deriveMuxedContractAddress(TEST_CONTRACT_ID, "1001");
    expect(w.startsWith("W")).toBe(true);
    expect(isMuxedContractAddress(w)).toBe(true);
  });

  it("rejects invalid base contract ID", () => {
    expect(() => deriveMuxedContractAddress("GABC123", "1001")).toThrow("Invalid base contract ID");
  });
});

describe("decodeMuxedContractAddress", () => {
  it("round-trips basic ID", () => {
    const w = deriveMuxedContractAddress(TEST_CONTRACT_ID, "1001");
    const decoded = decodeMuxedContractAddress(w);
    expect(decoded.baseContractId).toBe(TEST_CONTRACT_ID);
    expect(decoded.subAccountId).toBe("1001");
  });

  it("round-trips ID > 2^53-1", () => {
    const w = deriveMuxedContractAddress(TEST_CONTRACT_ID, "9007199254740995");
    const decoded = decodeMuxedContractAddress(w);
    expect(decoded.subAccountId).toBe("9007199254740995");
  });

  it("round-trips max u64", () => {
    const w = deriveMuxedContractAddress(TEST_CONTRACT_ID, "18446744073709551615");
    const decoded = decodeMuxedContractAddress(w);
    expect(decoded.subAccountId).toBe("18446744073709551615");
  });

  it("rejects non-W address", () => {
    expect(() => decodeMuxedContractAddress(TEST_CONTRACT_ID)).toThrow("Invalid muxed contract address");
  });
});

describe("verifyMuxedRoundTrip", () => {
  it("confirms parity for valid pairs", () => {
    expect(verifyMuxedRoundTrip(TEST_CONTRACT_ID, "1")).toBe(true);
    expect(verifyMuxedRoundTrip(TEST_CONTRACT_ID, "9007199254740995")).toBe(true);
    expect(verifyMuxedRoundTrip(TEST_CONTRACT_ID, "18446744073709551615")).toBe(true);
  });
});

describe("address type checks", () => {
  it("identifies base contract address", () => {
    expect(isBaseContractAddress(TEST_CONTRACT_ID)).toBe(true);
    expect(isBaseContractAddress("GABC123")).toBe(false);
  });

  it("identifies muxed contract address", () => {
    const w = deriveMuxedContractAddress(TEST_CONTRACT_ID, "42");
    expect(isMuxedContractAddress(w)).toBe(true);
    expect(isMuxedContractAddress(TEST_CONTRACT_ID)).toBe(false);
  });
});
