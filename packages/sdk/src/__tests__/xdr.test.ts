import { describe, it, expect } from "vitest";
import { xdr, scValToNative } from "@stellar/stellar-sdk";
import {
  addressToScVal,
  u64ToScVal,
  i128ToScVal,
  bytes32ToScVal,
  roleToScVal,
  operatorPolicyToScVal,
  proposalActionToScVal,
  derivePayoutIdHex,
} from "../xdr.js";
import type { OperatorPolicy, ProposalAction } from "../types.js";

const TEST_G_ADDR = "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7";
const TEST_C_ADDR = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";

describe("addressToScVal", () => {
  it("encodes a valid G... address", () => {
    const scVal = addressToScVal(TEST_G_ADDR);
    expect(scVal).toBeDefined();
  });

  it("encodes a valid C... address", () => {
    const scVal = addressToScVal(TEST_C_ADDR);
    expect(scVal).toBeDefined();
  });

  it("rejects W... muxed contract address", () => {
    expect(() => addressToScVal("WDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCAAAAAAAAAAD5F2AM")).toThrow("Muxed addresses");
  });

  it("rejects M... muxed account address", () => {
    expect(() => addressToScVal("MAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCAAAAAAAAAAD5F2AM")).toThrow("Muxed addresses");
  });
});

describe("u64ToScVal", () => {
  it("encodes zero", () => {
    const scVal = u64ToScVal(0n);
    expect(scVal).toBeDefined();
  });

  it("encodes max u64", () => {
    const scVal = u64ToScVal(18446744073709551615n);
    expect(scVal).toBeDefined();
  });

  it("accepts string input", () => {
    const scVal = u64ToScVal("9007199254740995");
    expect(scVal).toBeDefined();
  });

  it("rejects negative values", () => {
    expect(() => u64ToScVal(-1n)).toThrow("out of range");
  });

  it("rejects values exceeding u64 max", () => {
    expect(() => u64ToScVal(18446744073709551616n)).toThrow("out of range");
  });
});

describe("i128ToScVal", () => {
  it("encodes a positive amount", () => {
    const scVal = i128ToScVal(1000000000n);
    expect(scVal).toBeDefined();
  });

  it("accepts string input", () => {
    const scVal = i128ToScVal("999999999999999999");
    expect(scVal).toBeDefined();
  });
});

describe("bytes32ToScVal", () => {
  it("encodes 64 hex chars", () => {
    const hex = "a".repeat(64);
    const scVal = bytes32ToScVal(hex);
    expect(scVal).toBeDefined();
  });

  it("strips 0x prefix", () => {
    const hex = "0x" + "b".repeat(64);
    const scVal = bytes32ToScVal(hex);
    expect(scVal).toBeDefined();
  });

  it("rejects wrong length", () => {
    expect(() => bytes32ToScVal("ab")).toThrow("64 hex chars");
  });

  it("rejects non-hex", () => {
    expect(() => bytes32ToScVal("g".repeat(64))).toThrow("64 hex chars");
  });
});

describe("roleToScVal", () => {
  it("encodes Operator role", () => {
    const scVal = roleToScVal("Operator");
    const native = scValToNative(scVal);
    expect(native).toEqual(["Operator"]);
  });

  it("encodes Guardian role", () => {
    const scVal = roleToScVal("Guardian");
    const native = scValToNative(scVal);
    expect(native).toEqual(["Guardian"]);
  });
});

describe("operatorPolicyToScVal", () => {
  it("encodes a policy with alphabetically sorted keys", () => {
    const policy: OperatorPolicy = {
      per_tx_limit: 10000000n,
      window_limit: 50000000n,
      window_secs: 86400n,
      require_allowlist: true,
    };
    const scVal = operatorPolicyToScVal(policy);
    const native = scValToNative(scVal) as Record<string, unknown>;
    const keys = Object.keys(native);
    expect(keys).toEqual(["per_tx_limit", "require_allowlist", "window_limit", "window_secs"]);
  });
});

describe("proposalActionToScVal", () => {
  it("encodes Unpause", () => {
    const action: ProposalAction = { tag: "Unpause" };
    const scVal = proposalActionToScVal(action);
    const native = scValToNative(scVal);
    expect(native).toEqual(["Unpause"]);
  });

  it("encodes AddAdmin with address", () => {
    const action: ProposalAction = { tag: "AddAdmin", address: TEST_G_ADDR };
    const scVal = proposalActionToScVal(action);
    expect(scVal).toBeDefined();
  });

  it("encodes SetThreshold with u32", () => {
    const action: ProposalAction = { tag: "SetThreshold", threshold: 2 };
    const scVal = proposalActionToScVal(action);
    expect(scVal).toBeDefined();
  });
});

describe("derivePayoutIdHex", () => {
  it("produces deterministic 64-char hex", () => {
    const id = derivePayoutIdHex("muxvault", "1001", "INV-001");
    expect(id).toHaveLength(64);
    expect(/^[0-9a-f]{64}$/.test(id)).toBe(true);
  });

  it("is deterministic across calls", () => {
    const id1 = derivePayoutIdHex("muxvault", "1001", "INV-001");
    const id2 = derivePayoutIdHex("muxvault", "1001", "INV-001");
    expect(id1).toBe(id2);
  });

  it("changes with different inputs", () => {
    const id1 = derivePayoutIdHex("muxvault", "1001", "INV-001");
    const id2 = derivePayoutIdHex("muxvault", "1002", "INV-001");
    expect(id1).not.toBe(id2);
  });
});
