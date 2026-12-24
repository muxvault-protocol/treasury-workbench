import {
  Account,
  Asset,
  Contract,
  Keypair,
  Networks,
  TransactionBuilder,
  xdr,
  Address,
  nativeToScVal,
} from "@stellar/stellar-sdk";
import { rpc } from "@stellar/stellar-sdk";

export interface SacTransferParams {
  rpcUrl: string;
  networkPassphrase: string;
  signerKeypair: typeof Keypair.prototype;
  sacContractId: string;
  from: string;
  to: string;
  amount: bigint;
}

export async function buildMuxedSacTransfer(params: SacTransferParams): Promise<{
  transaction: ReturnType<typeof TransactionBuilder.prototype.build>;
  prepared: Awaited<ReturnType<typeof rpc.Server.prototype.prepareTransaction>>;
}> {
  const server = new rpc.Server(params.rpcUrl);
  const sourceAccount = await server.getAccount(params.signerKeypair.publicKey());

  const builder = new TransactionBuilder(sourceAccount, {
    fee: "100",
    networkPassphrase: params.networkPassphrase,
  });

  const sacContract = new Contract(params.sacContractId);
  const fromScVal = Address.fromString(params.from).toScVal();
  const toScVal = Address.fromString(params.to).toScVal();
  const amountScVal = nativeToScVal(params.amount, { type: "i128" });

  builder.addOperation(sacContract.call("transfer", fromScVal, toScVal, amountScVal));
  builder.setTimeout(60);

  const tx = builder.build();
  const prepared = await server.prepareTransaction(tx);

  return { transaction: tx, prepared };
}

export async function submitSacTransfer(params: SacTransferParams): Promise<{
  hash: string;
  ledger: number;
}> {
  const server = new rpc.Server(params.rpcUrl);
  const { prepared } = await buildMuxedSacTransfer(params);

  if ("sign" in prepared && typeof prepared.sign === "function") {
    (prepared as { sign: (kp: typeof Keypair.prototype) => void }).sign(params.signerKeypair);
  }

  const sendResp = await server.sendTransaction(prepared as unknown as Parameters<typeof server.sendTransaction>[0]);

  if (sendResp.status === "ERROR") {
    throw new Error(`SAC transfer submission failed: ${sendResp.status}`);
  }

  let getResp = await server.getTransaction(sendResp.hash);
  const maxAttempts = 30;
  let attempts = 0;

  while (getResp.status === "NOT_FOUND" && attempts < maxAttempts) {
    await new Promise((r) => setTimeout(r, 1000));
    getResp = await server.getTransaction(sendResp.hash);
    attempts++;
  }

  if (getResp.status === "SUCCESS") {
    return { hash: sendResp.hash, ledger: getResp.ledger };
  }

  throw new Error(`SAC transfer failed with status: ${getResp.status}`);
}

export async function sendDirectCAddressTransfer(params: SacTransferParams): Promise<{
  hash: string;
  ledger: number;
}> {
  if (params.to.startsWith("W")) {
    throw new Error("sendDirectCAddressTransfer requires a base C... address, not a W... muxed address");
  }
  return submitSacTransfer(params);
}
