import { describe, it, expect } from "vitest";
import type { BucketType } from "@muxvault/sdk";

describe("deposit bucket routing", () => {
  function routeDeposit(
    subAccountId: string | null,
    knownIds: Set<string>,
  ): BucketType {
    if (subAccountId === null) return "SUSPENSE_UNMUXED";
    if (knownIds.has(subAccountId)) return "CUSTOMER";
    return "SUSPENSE_UNKNOWN_ID";
  }

  it("routes muxed deposit to CUSTOMER when ID is known", () => {
    const known = new Set(["1001", "1002"]);
    expect(routeDeposit("1001", known)).toBe("CUSTOMER");
  });

  it("routes muxed deposit to SUSPENSE_UNKNOWN_ID when ID is not registered", () => {
    const known = new Set(["1001"]);
    expect(routeDeposit("9999", known)).toBe("SUSPENSE_UNKNOWN_ID");
  });

  it("routes unmuxed deposit to SUSPENSE_UNMUXED", () => {
    const known = new Set(["1001"]);
    expect(routeDeposit(null, known)).toBe("SUSPENSE_UNMUXED");
  });

  it("handles large sub_account_id > 2^53-1", () => {
    const known = new Set(["9007199254740995"]);
    expect(routeDeposit("9007199254740995", known)).toBe("CUSTOMER");
  });

  it("distinguishes between different large IDs", () => {
    const known = new Set(["9007199254740995"]);
    expect(routeDeposit("9007199254740996", known)).toBe("SUSPENSE_UNKNOWN_ID");
  });
});

describe("idempotent insert simulation", () => {
  it("tracks unique events by composite key", () => {
    const seen = new Set<string>();

    function tryInsert(
      network: string,
      txHash: string,
      opIndex: number,
      eventIndex: number,
    ): boolean {
      const key = `${network}:${txHash}:${opIndex}:${eventIndex}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }

    expect(tryInsert("testnet", "tx1", 0, 0)).toBe(true);
    expect(tryInsert("testnet", "tx1", 0, 0)).toBe(false);
    expect(tryInsert("testnet", "tx1", 0, 1)).toBe(true);
    expect(tryInsert("testnet", "tx2", 0, 0)).toBe(true);
  });
});
