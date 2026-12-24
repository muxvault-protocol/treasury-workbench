import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  parseSacDepositEvent,
  parseVaultOutflowEvent,
  parseHorizonContractCredited,
  buildSacDepositFilters,
  buildVaultOutflowFilters,
} from "../events.js";
import { xdr, nativeToScVal, scValToNative, Address } from "@stellar/stellar-sdk";
import type { rpc } from "@stellar/stellar-sdk";

const __dirname = dirname(fileURLToPath(import.meta.url));

const TEST_VAULT_C = "CAAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQC526";
const TEST_SAC_C = "CABAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAFNSZ";

function makeBaseEvent(): rpc.Api.EventResponse {
  return {
    id: "test-event-1",
    type: "contract" as const,
    ledger: 50000,
    ledgerClosedAt: "2024-01-15T12:00:00Z",
    transactionIndex: 0,
    operationIndex: 0,
    txHash: "abc123def456",
    topic: [],
    value: xdr.ScVal.scvVoid(),
  };
}

describe("parseSacDepositEvent", () => {
  it("parses muxed deposit with map value (amount + to_muxed_id)", () => {
    const event = makeBaseEvent();
    event.value = nativeToScVal(
      { amount: 1000000000n, to_muxed_id: 1001n },
      {
        type: {
          amount: ["symbol", null, "i128"],
          to_muxed_id: ["symbol", null, "u64"],
        } as never,
      },
    );

    const parsed = parseSacDepositEvent(event);
    expect(parsed).not.toBeNull();
    expect(parsed!.amount).toBe("1000000000");
    expect(parsed!.sub_account_id).toBe("1001");
    expect(parsed!.tx_hash).toBe("abc123def456");
  });

  it("parses unmuxed deposit with plain i128 value", () => {
    const event = makeBaseEvent();
    event.value = nativeToScVal(500000000n, { type: "i128" });

    const parsed = parseSacDepositEvent(event);
    expect(parsed).not.toBeNull();
    expect(parsed!.amount).toBe("500000000");
    expect(parsed!.sub_account_id).toBeNull();
  });

  it("handles sub_account_id > 2^53-1", () => {
    const event = makeBaseEvent();
    event.value = nativeToScVal(
      { amount: 250000000n, to_muxed_id: 9007199254740995n },
      {
        type: {
          amount: ["symbol", null, "i128"],
          to_muxed_id: ["symbol", null, "u64"],
        } as never,
      },
    );

    const parsed = parseSacDepositEvent(event);
    expect(parsed).not.toBeNull();
    expect(parsed!.sub_account_id).toBe("9007199254740995");
  });

  it("handles max u64 sub_account_id", () => {
    const event = makeBaseEvent();
    event.value = nativeToScVal(
      { amount: 100000000n, to_muxed_id: 18446744073709551615n },
      {
        type: {
          amount: ["symbol", null, "i128"],
          to_muxed_id: ["symbol", null, "u64"],
        } as never,
      },
    );

    const parsed = parseSacDepositEvent(event);
    expect(parsed).not.toBeNull();
    expect(parsed!.sub_account_id).toBe("18446744073709551615");
  });

  it("parses event with real Address.fromString C-address topics", () => {
    const event = makeBaseEvent();
    event.topic = [
      xdr.ScVal.scvSymbol("transfer"),
      Address.fromString(TEST_SAC_C).toScVal(),
      Address.fromString(TEST_VAULT_C).toScVal(),
    ];
    event.value = nativeToScVal(
      { amount: 777000000n, to_muxed_id: 42n },
      {
        type: {
          amount: ["symbol", null, "i128"],
          to_muxed_id: ["symbol", null, "u64"],
        } as never,
      },
    );

    const parsed = parseSacDepositEvent(event);
    expect(parsed).not.toBeNull();
    expect(parsed!.amount).toBe("777000000");
    expect(parsed!.sub_account_id).toBe("42");
  });
});

describe("parseVaultOutflowEvent", () => {
  it("parses payout_executed event", () => {
    const event = makeBaseEvent();
    event.topic = [
      xdr.ScVal.scvSymbol("payout_executed"),
      Address.fromString(TEST_VAULT_C).toScVal(),
      Address.fromString(TEST_SAC_C).toScVal(),
    ];

    const payoutIdBytes = new Uint8Array(32);
    payoutIdBytes.fill(0xab);
    event.value = nativeToScVal({
      to: TEST_VAULT_C,
      amount: 5000000n,
      sub_account_id: 1001n,
      payout_id: Buffer.from(payoutIdBytes),
    }, {
      type: {
        to: ["symbol", null, "address"],
        amount: ["symbol", null, "i128"],
        sub_account_id: ["symbol", null, "u64"],
        payout_id: ["symbol", null, "bytes"],
      } as never,
    });

    const parsed = parseVaultOutflowEvent(event);
    expect(parsed).not.toBeNull();
    expect(parsed!.kind).toBe("Payout");
    expect(parsed!.amount).toBe("5000000");
    expect(parsed!.payout_id_hex).toHaveLength(64);
  });

  it("parses sweep_executed event", () => {
    const event = makeBaseEvent();
    event.topic = [
      xdr.ScVal.scvSymbol("sweep_executed"),
      Address.fromString(TEST_VAULT_C).toScVal(),
      Address.fromString(TEST_SAC_C).toScVal(),
    ];

    event.value = nativeToScVal({
      to: TEST_VAULT_C,
      amount: 10000000n,
      payout_id: Buffer.from(new Uint8Array(32)),
    }, {
      type: {
        to: ["symbol", null, "address"],
        amount: ["symbol", null, "i128"],
        payout_id: ["symbol", null, "bytes"],
      } as never,
    });

    const parsed = parseVaultOutflowEvent(event);
    expect(parsed).not.toBeNull();
    expect(parsed!.kind).toBe("Sweep");
  });

  it("returns null for unknown event types", () => {
    const event = makeBaseEvent();
    event.topic = [xdr.ScVal.scvSymbol("unknown_event")];
    const parsed = parseVaultOutflowEvent(event);
    expect(parsed).toBeNull();
  });
});

describe("parseHorizonContractCredited", () => {
  it("parses contract_credited with muxed fields", () => {
    const fixture = JSON.parse(
      readFileSync(join(__dirname, "fixtures/horizon-contract-credited.json"), "utf-8"),
    );
    const records = fixture._embedded.records as Record<string, unknown>[];

    const result = parseHorizonContractCredited(records[0]!);
    expect(result).not.toBeNull();
    expect(result!.type).toBe("contract_credited");
    expect(result!.contract).toBe("CAAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQC526");
    expect(result!.contract_muxed).toBe("WAAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAAAAAAAAAAD5GVWI");
    expect(result!.contract_muxed_id).toBe("1001");
    expect(result!.amount).toBe("100.0000000");
    expect(result!.asset_code).toBe("tUSDC");
  });

  it("parses contract_credited without muxed fields (unmuxed deposit)", () => {
    const fixture = JSON.parse(
      readFileSync(join(__dirname, "fixtures/horizon-contract-credited.json"), "utf-8"),
    );
    const records = fixture._embedded.records as Record<string, unknown>[];

    const result = parseHorizonContractCredited(records[1]!);
    expect(result).not.toBeNull();
    expect(result!.contract_muxed).toBeUndefined();
    expect(result!.contract_muxed_id).toBeUndefined();
    expect(result!.amount).toBe("50.0000000");
  });

  it("returns null for non-contract_credited effects", () => {
    const fixture = JSON.parse(
      readFileSync(join(__dirname, "fixtures/horizon-contract-credited.json"), "utf-8"),
    );
    const records = fixture._embedded.records as Record<string, unknown>[];

    const result = parseHorizonContractCredited(records[2]!);
    expect(result).toBeNull();
  });
});

describe("buildSacDepositFilters", () => {
  it("produces filter with correct structure", () => {
    const filters = buildSacDepositFilters(TEST_VAULT_C, TEST_VAULT_C);
    expect(filters).toHaveLength(1);
    expect(filters[0]!.type).toBe("contract");
    expect(filters[0]!.contractIds).toEqual([TEST_VAULT_C]);
    expect(filters[0]!.topics).toHaveLength(2);
  });
});

describe("buildVaultOutflowFilters", () => {
  it("produces filter with correct structure", () => {
    const filters = buildVaultOutflowFilters(TEST_VAULT_C);
    expect(filters).toHaveLength(1);
    expect(filters[0]!.type).toBe("contract");
    expect(filters[0]!.contractIds).toEqual([TEST_VAULT_C]);
    expect(filters[0]!.topics).toHaveLength(2);
  });
});
