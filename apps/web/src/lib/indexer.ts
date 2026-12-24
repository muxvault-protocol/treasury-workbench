import { rpc } from "@stellar/stellar-sdk";
import {
  buildSacDepositFilters,
  buildVaultOutflowFilters,
  parseSacDepositEvent,
  parseVaultOutflowEvent,
} from "@muxvault/sdk";
import type { ParsedSacDeposit, ParsedVaultOutflow, BucketType } from "@muxvault/sdk";
import { query, withAdvisoryLock } from "./db.js";

const ADVISORY_LOCK_ID = 84003001;

interface IndexerConfig {
  rpcUrl: string;
  networkPassphrase: string;
  vaultContractId: string;
  tusdcContractId: string;
  deployedLedger: number;
}

interface SyncResult {
  depositsInserted: number;
  outflowsInserted: number;
  lastLedger: number;
  skipped: boolean;
}

export async function syncEvents(config: IndexerConfig): Promise<SyncResult> {
  const result = await withAdvisoryLock(ADVISORY_LOCK_ID, async () => {
    return syncEventsInner(config);
  });

  if (result === null) {
    return { depositsInserted: 0, outflowsInserted: 0, lastLedger: 0, skipped: true };
  }
  return result;
}

async function syncEventsInner(config: IndexerConfig): Promise<SyncResult> {
  const server = new rpc.Server(config.rpcUrl);

  const checkpointRes = await query<{ last_ledger_seq: number; last_cursor: string }>(
    "SELECT last_ledger_seq, last_cursor FROM indexer_checkpoints WHERE id = 'default'",
  );

  let startLedger = config.deployedLedger;
  if (checkpointRes.rows[0]) {
    startLedger = checkpointRes.rows[0].last_ledger_seq + 1;
  }

  if (startLedger < 1) {
    startLedger = 1;
  }

  const depositFilters = buildSacDepositFilters(config.tusdcContractId, config.vaultContractId);
  const outflowFilters = buildVaultOutflowFilters(config.vaultContractId);

  let depositsInserted = 0;
  let outflowsInserted = 0;
  let highestLedger = startLedger;

  try {
    const depositEvents = await server.getEvents({
      startLedger,
      filters: depositFilters,
      limit: 100,
    });

    for (const event of depositEvents.events) {
      const deposit = parseSacDepositEvent(event);
      if (!deposit) continue;

      const bucket = await resolveDepositBucket(deposit, config.networkPassphrase);
      const inserted = await insertCredit(deposit, bucket, config.networkPassphrase);
      if (inserted) depositsInserted++;
      if (deposit.ledger > highestLedger) highestLedger = deposit.ledger;
    }
  } catch {
    // RPC may not have events in range yet
  }

  try {
    const outflowEvents = await server.getEvents({
      startLedger,
      filters: outflowFilters,
      limit: 100,
    });

    for (const event of outflowEvents.events) {
      const outflow = parseVaultOutflowEvent(event);
      if (!outflow) continue;

      const inserted = await insertOutflow(outflow);
      if (inserted) outflowsInserted++;
      if (outflow.ledger > highestLedger) highestLedger = outflow.ledger;
    }
  } catch {
    // RPC may not have events in range yet
  }

  await query(
    `INSERT INTO indexer_checkpoints (id, last_ledger_seq, last_cursor, updated_at)
     VALUES ('default', $1, '', NOW())
     ON CONFLICT (id) DO UPDATE SET last_ledger_seq = $1, updated_at = NOW()`,
    [highestLedger],
  );

  return { depositsInserted, outflowsInserted, lastLedger: highestLedger, skipped: false };
}

async function resolveDepositBucket(
  deposit: ParsedSacDeposit,
  _networkPassphrase: string,
): Promise<BucketType> {
  if (deposit.sub_account_id === null) {
    return "SUSPENSE_UNMUXED";
  }

  const res = await query<{ sub_account_id: string }>(
    "SELECT sub_account_id FROM sub_accounts WHERE sub_account_id = $1",
    [deposit.sub_account_id],
  );

  if (res.rows.length > 0) {
    return "CUSTOMER";
  }

  return "SUSPENSE_UNKNOWN_ID";
}

async function insertCredit(
  deposit: ParsedSacDeposit,
  bucket: BucketType,
  networkPassphrase: string,
): Promise<boolean> {
  const res = await query(
    `INSERT INTO ledger_credits
       (network_passphrase, tx_hash, op_index, event_index, ledger, amount, sub_account_id, bucket_type)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (network_passphrase, tx_hash, op_index, event_index) DO NOTHING`,
    [
      networkPassphrase,
      deposit.tx_hash,
      deposit.op_index,
      deposit.event_index,
      deposit.ledger,
      deposit.amount,
      deposit.sub_account_id,
      bucket,
    ],
  );
  return (res.rowCount ?? 0) > 0;
}

async function insertOutflow(outflow: ParsedVaultOutflow): Promise<boolean> {
  const res = await query(
    `INSERT INTO ledger_outflows
       (payout_id_hex, tx_hash, ledger, kind, asset, operator, destination, amount, sub_account_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (payout_id_hex) DO NOTHING`,
    [
      outflow.payout_id_hex,
      outflow.tx_hash,
      outflow.ledger,
      outflow.kind,
      outflow.asset,
      outflow.operator,
      outflow.destination,
      outflow.amount,
      outflow.sub_account_id,
    ],
  );
  return (res.rowCount ?? 0) > 0;
}
