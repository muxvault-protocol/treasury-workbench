import { xdr, scValToNative, Address } from "@stellar/stellar-sdk";
import { rpc } from "@stellar/stellar-sdk";
import type {
  ParsedSacDeposit,
  ParsedVaultOutflow,
  HorizonContractCredited,
} from "./types.js";

type EventResponse = rpc.Api.EventResponse;

function scValToBase64(val: xdr.ScVal): string {
  return val.toXDR("base64");
}

export function buildSacDepositFilters(
  sacContractId: string,
  vaultContractId: string,
): rpc.Api.EventFilter[] {
  const transferSym = scValToBase64(xdr.ScVal.scvSymbol("transfer"));
  const mintSym = scValToBase64(xdr.ScVal.scvSymbol("mint"));
  const vaultAddr = scValToBase64(Address.fromString(vaultContractId).toScVal());

  return [
    {
      type: "contract",
      contractIds: [sacContractId],
      topics: [
        [transferSym, "*", vaultAddr, "*"],
        [mintSym, vaultAddr, "*"],
      ],
    },
  ];
}

export function buildVaultOutflowFilters(
  vaultContractId: string,
): rpc.Api.EventFilter[] {
  const payoutSym = scValToBase64(xdr.ScVal.scvSymbol("payout_executed"));
  const sweepSym = scValToBase64(xdr.ScVal.scvSymbol("sweep_executed"));

  return [
    {
      type: "contract",
      contractIds: [vaultContractId],
      topics: [
        [payoutSym, "*", "*"],
        [sweepSym, "*", "*"],
      ],
    },
  ];
}

export function parseSacDepositEvent(
  event: EventResponse,
): ParsedSacDeposit | null {
  const valueScVal = event.value;
  const native = scValToNative(valueScVal);
  let amount: string | undefined;
  let subAccountId: string | null = null;

  if (native !== null && typeof native === "object" && !Array.isArray(native)) {
    const map = native as Record<string, unknown>;
    if (map["amount"] !== undefined) {
      amount = BigInt(map["amount"] as string | number | bigint).toString();
    }
    if (map["to_muxed_id"] !== undefined) {
      subAccountId = BigInt(map["to_muxed_id"] as string | number | bigint).toString();
    }
    if (!amount) return null;
  } else if (typeof native === "bigint" || typeof native === "number" || typeof native === "string") {
    amount = BigInt(native).toString();
  } else {
    return null;
  }

  return {
    tx_hash: event.txHash,
    ledger: event.ledger,
    event_index: 0,
    op_index: event.operationIndex,
    amount,
    sub_account_id: subAccountId,
    timestamp: event.ledgerClosedAt ? new Date(event.ledgerClosedAt).getTime() : 0,
  };
}

export function parseVaultOutflowEvent(
  event: EventResponse,
): ParsedVaultOutflow | null {
  if (!event.topic || event.topic.length < 1) return null;

  const eventName = scValToNative(event.topic[0]!) as string;

  let kind: "Payout" | "Sweep";
  if (eventName === "payout_executed") {
    kind = "Payout";
  } else if (eventName === "sweep_executed") {
    kind = "Sweep";
  } else {
    return null;
  }

  const asset = event.topic[1] ? scValToNative(event.topic[1]) as string : "";
  const operator = event.topic[2] ? scValToNative(event.topic[2]) as string : "";

  const data = scValToNative(event.value) as Record<string, unknown>;

  const payoutIdBytes = data["payout_id"];
  let payoutIdHex = "";
  if (payoutIdBytes instanceof Uint8Array || Buffer.isBuffer(payoutIdBytes)) {
    payoutIdHex = Buffer.from(payoutIdBytes).toString("hex");
  } else if (typeof payoutIdBytes === "string") {
    payoutIdHex = payoutIdBytes;
  }

  return {
    tx_hash: event.txHash,
    ledger: event.ledger,
    event_index: 0,
    payout_id_hex: payoutIdHex,
    kind,
    asset,
    operator,
    destination: (data["to"] as string) ?? "",
    amount: BigInt((data["amount"] as string | number | bigint) ?? 0).toString(),
    sub_account_id: BigInt((data["sub_account_id"] as string | number | bigint) ?? 0).toString(),
    timestamp: event.ledgerClosedAt ? new Date(event.ledgerClosedAt).getTime() : 0,
  };
}

export function parseHorizonContractCredited(
  effect: Record<string, unknown>,
): HorizonContractCredited | null {
  if (effect["type"] !== "contract_credited") return null;

  return {
    id: effect["id"] as string,
    type: "contract_credited",
    contract: effect["contract"] as string,
    contract_muxed: effect["contract_muxed"] as string | undefined,
    contract_muxed_id: effect["contract_muxed_id"] as string | undefined,
    asset_type: effect["asset_type"] as string,
    asset_code: effect["asset_code"] as string | undefined,
    asset_issuer: effect["asset_issuer"] as string | undefined,
    amount: effect["amount"] as string,
  };
}

export async function fetchRpcEvents(
  rpcUrl: string,
  filters: rpc.Api.EventFilter[],
  startLedger: number,
  limit: number = 100,
): Promise<rpc.Api.GetEventsResponse> {
  const server = new rpc.Server(rpcUrl);
  return server.getEvents({
    startLedger,
    filters,
    limit,
  });
}
