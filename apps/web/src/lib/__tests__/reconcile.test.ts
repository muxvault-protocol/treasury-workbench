import { describe, it, expect } from "vitest";

describe("reconciliation invariant", () => {
  it("delta is zero when on-chain equals customer + suspense - outflows", () => {
    const onChainBalance = 1000000000n;
    const customerCredits = 600000000n;
    const suspenseTotal = 500000000n;
    const confirmedOutflows = 100000000n;

    const expected = customerCredits + suspenseTotal - confirmedOutflows;
    const delta = onChainBalance - expected;
    expect(delta).toBe(0n);
  });

  it("delta is non-zero when balances drift", () => {
    const onChainBalance = 900000000n;
    const customerCredits = 600000000n;
    const suspenseTotal = 500000000n;
    const confirmedOutflows = 100000000n;

    const expected = customerCredits + suspenseTotal - confirmedOutflows;
    const delta = onChainBalance - expected;
    expect(delta).not.toBe(0n);
    expect(delta).toBe(-100000000n);
  });

  it("handles zero balances correctly", () => {
    const delta = 0n - (0n + 0n - 0n);
    expect(delta).toBe(0n);
  });

  it("handles large stroop values without overflow", () => {
    const large = 999999999999999999999999999999999999999n;
    const expected = large + 0n - 0n;
    const delta = large - expected;
    expect(delta).toBe(0n);
  });
});
