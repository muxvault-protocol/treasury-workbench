import {
  encodeMuxedContractAddress,
  extractBaseAddress,
  StrKey,
} from "@stellar/stellar-sdk";

const MAX_U64 = 18446744073709551615n;

export function validateSubAccountId(id: string): bigint {
  if (!/^\d+$/.test(id)) {
    throw new Error(`Invalid sub_account_id: must contain only digits, got "${id}"`);
  }
  if (id !== String(BigInt(id))) {
    throw new Error(`Invalid sub_account_id: leading zeros or non-canonical form "${id}"`);
  }
  const value = BigInt(id);
  if (value === 0n) {
    throw new Error("Invalid sub_account_id: must not be zero");
  }
  if (value > MAX_U64) {
    throw new Error(`Invalid sub_account_id: exceeds u64 max (${MAX_U64})`);
  }
  return value;
}

export function deriveMuxedContractAddress(
  baseContractId: string,
  subAccountId: string,
): string {
  if (!StrKey.isValidContract(baseContractId)) {
    throw new Error(`Invalid base contract ID: "${baseContractId}"`);
  }
  validateSubAccountId(subAccountId);
  return encodeMuxedContractAddress(baseContractId, subAccountId);
}

export function decodeMuxedContractAddress(wAddress: string): {
  baseContractId: string;
  subAccountId: string;
} {
  if (!StrKey.isValidMuxedContract(wAddress)) {
    throw new Error(`Invalid muxed contract address: "${wAddress}"`);
  }
  const baseContractId = extractBaseAddress(wAddress);
  const raw = StrKey.decodeMuxedContract(wAddress);
  const idBytes = raw.slice(32, 40);
  let id = 0n;
  for (let i = 0; i < 8; i++) {
    id = (id << 8n) | BigInt(idBytes[i]!);
  }
  return { baseContractId, subAccountId: id.toString() };
}

export function verifyMuxedRoundTrip(
  baseContractId: string,
  subAccountId: string,
): boolean {
  const wAddress = deriveMuxedContractAddress(baseContractId, subAccountId);
  const decoded = decodeMuxedContractAddress(wAddress);
  return decoded.baseContractId === baseContractId && decoded.subAccountId === subAccountId;
}

export function isMuxedContractAddress(address: string): boolean {
  return StrKey.isValidMuxedContract(address);
}

export function isBaseContractAddress(address: string): boolean {
  return StrKey.isValidContract(address);
}
