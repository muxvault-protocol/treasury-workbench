import { Address, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import { createHash } from "node:crypto";
import type { OperatorPolicy, ProposalAction, Role } from "./types.js";

const MAX_U64 = 18446744073709551615n;

export function addressToScVal(addr: string): xdr.ScVal {
  if (addr.startsWith("W") || addr.startsWith("M")) {
    throw new Error(`Muxed addresses (W.../M...) cannot be used in contract parameters: "${addr}"`);
  }
  return Address.fromString(addr).toScVal();
}

export function u64ToScVal(id: string | bigint): xdr.ScVal {
  const v = typeof id === "bigint" ? id : BigInt(id);
  if (v < 0n || v > MAX_U64) {
    throw new Error(`u64 value out of range: ${v}`);
  }
  return xdr.ScVal.scvU64(xdr.Uint64.fromString(v.toString()));
}

export function i128ToScVal(amount: string | bigint): xdr.ScVal {
  return nativeToScVal(BigInt(amount), { type: "i128" });
}

export function bytes32ToScVal(hex64: string): xdr.ScVal {
  const cleaned = hex64.startsWith("0x") ? hex64.slice(2) : hex64;
  if (!/^[0-9a-fA-F]{64}$/.test(cleaned)) {
    throw new Error(`Expected exactly 64 hex chars (32 bytes), got ${cleaned.length} chars`);
  }
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    bytes[i] = parseInt(cleaned.slice(i * 2, i * 2 + 2), 16);
  }
  return xdr.ScVal.scvBytes(Buffer.from(bytes));
}

export function roleToScVal(role: Role): xdr.ScVal {
  return xdr.ScVal.scvVec([xdr.ScVal.scvSymbol(role)]);
}

export function operatorPolicyToScVal(policy: OperatorPolicy): xdr.ScVal {
  const entries = [
    new xdr.ScMapEntry({
      key: xdr.ScVal.scvSymbol("per_tx_limit"),
      val: i128ToScVal(policy.per_tx_limit),
    }),
    new xdr.ScMapEntry({
      key: xdr.ScVal.scvSymbol("require_allowlist"),
      val: xdr.ScVal.scvBool(policy.require_allowlist),
    }),
    new xdr.ScMapEntry({
      key: xdr.ScVal.scvSymbol("window_limit"),
      val: i128ToScVal(policy.window_limit),
    }),
    new xdr.ScMapEntry({
      key: xdr.ScVal.scvSymbol("window_secs"),
      val: u64ToScVal(policy.window_secs),
    }),
  ];
  return xdr.ScVal.scvMap(entries);
}

export function proposalActionToScVal(action: ProposalAction): xdr.ScVal {
  switch (action.tag) {
    case "AddAdmin":
      return xdr.ScVal.scvVec([
        xdr.ScVal.scvSymbol("AddAdmin"),
        addressToScVal(action.address),
      ]);
    case "RemoveAdmin":
      return xdr.ScVal.scvVec([
        xdr.ScVal.scvSymbol("RemoveAdmin"),
        addressToScVal(action.address),
      ]);
    case "SetThreshold":
      return xdr.ScVal.scvVec([
        xdr.ScVal.scvSymbol("SetThreshold"),
        nativeToScVal(action.threshold, { type: "u32" }),
      ]);
    case "GrantRole":
      return xdr.ScVal.scvVec([
        xdr.ScVal.scvSymbol("GrantRole"),
        addressToScVal(action.address),
        roleToScVal(action.role),
      ]);
    case "RevokeRole":
      return xdr.ScVal.scvVec([
        xdr.ScVal.scvSymbol("RevokeRole"),
        addressToScVal(action.address),
        roleToScVal(action.role),
      ]);
    case "SetPolicy":
      return xdr.ScVal.scvVec([
        xdr.ScVal.scvSymbol("SetPolicy"),
        addressToScVal(action.operator),
        addressToScVal(action.asset),
        operatorPolicyToScVal(action.policy),
      ]);
    case "RemovePolicy":
      return xdr.ScVal.scvVec([
        xdr.ScVal.scvSymbol("RemovePolicy"),
        addressToScVal(action.operator),
        addressToScVal(action.asset),
      ]);
    case "SetAllowlist":
      return xdr.ScVal.scvVec([
        xdr.ScVal.scvSymbol("SetAllowlist"),
        addressToScVal(action.asset),
        addressToScVal(action.destination),
        xdr.ScVal.scvBool(action.allowed),
      ]);
    case "Unpause":
      return xdr.ScVal.scvVec([xdr.ScVal.scvSymbol("Unpause")]);
  }
}

export function derivePayoutIdHex(
  domain: string,
  subAccountId: string,
  externalRef: string,
): string {
  const input = `${domain}:${subAccountId}:${externalRef}`;
  return createHash("sha256").update(input).digest("hex");
}
