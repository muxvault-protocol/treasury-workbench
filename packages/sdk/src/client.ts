import {
  Account,
  Contract,
  Keypair,
  TransactionBuilder,
  xdr,
  nativeToScVal,
  scValToNative,
  Address,
} from "@stellar/stellar-sdk";
import { rpc } from "@stellar/stellar-sdk";
import type {
  VaultConfig,
  OperatorPolicy,
  SpendWindow,
  PayoutRecord,
  Proposal,
  Role,
} from "./types.js";
import {
  addressToScVal,
  u64ToScVal,
  i128ToScVal,
  bytes32ToScVal,
  roleToScVal,
  operatorPolicyToScVal,
  proposalActionToScVal,
} from "./xdr.js";
import type { ProposalAction } from "./types.js";
import { parseContractError, MuxVaultContractError } from "./errors.js";

const SIMULATION_SOURCE_SECRET = "SCZANGBA5YHTNYVVV3C7CAZMCLZPJVS6OQWAT6FKOO5SSCK3PALUNU4Y";
const SIMULATION_SOURCE_KP = Keypair.fromSecret(SIMULATION_SOURCE_SECRET);
const SIMULATION_SOURCE_PUBLIC_KEY = SIMULATION_SOURCE_KP.publicKey();

export interface MuxVaultClientConfig {
  rpcUrl: string;
  networkPassphrase: string;
  contractId: string;
}

export class MuxVaultClient {
  private readonly server: rpc.Server;
  private readonly contract: Contract;
  private readonly networkPassphrase: string;
  private readonly rpcUrl: string;
  public readonly contractId: string;

  constructor(config: MuxVaultClientConfig) {
    this.server = new rpc.Server(config.rpcUrl);
    this.contract = new Contract(config.contractId);
    this.networkPassphrase = config.networkPassphrase;
    this.contractId = config.contractId;
    this.rpcUrl = config.rpcUrl;
  }

  private async simulateRead(method: string, ...args: xdr.ScVal[]): Promise<xdr.ScVal> {
    const account = new Account(SIMULATION_SOURCE_PUBLIC_KEY, "0");
    const tx = new TransactionBuilder(account, {
      fee: "100",
      networkPassphrase: this.networkPassphrase,
    })
      .addOperation(this.contract.call(method, ...args))
      .setTimeout(30)
      .build();

    const sim = await this.server.simulateTransaction(tx);
    if (!rpc.Api.isSimulationSuccess(sim)) {
      const errStr = JSON.stringify(sim);
      const parsed = parseContractError(errStr);
      if (parsed) throw parsed;
      throw new Error(`Simulation failed for ${method}: ${errStr}`);
    }
    return sim.result!.retval;
  }

  private async submitWrite(
    signerKeypair: typeof Keypair.prototype,
    method: string,
    ...args: xdr.ScVal[]
  ): Promise<{ hash: string; ledger: number; retval: xdr.ScVal }> {
    const sourceAccount = await this.server.getAccount(signerKeypair.publicKey());
    const tx = new TransactionBuilder(sourceAccount, {
      fee: "100",
      networkPassphrase: this.networkPassphrase,
    })
      .addOperation(this.contract.call(method, ...args))
      .setTimeout(60)
      .build();

    let prepared: Awaited<ReturnType<typeof this.server.prepareTransaction>>;
    try {
      prepared = await this.server.prepareTransaction(tx);
    } catch (err: unknown) {
      const errStr = err instanceof Error ? err.message : String(err);
      const parsed = parseContractError(errStr);
      if (parsed) throw parsed;
      throw err;
    }

    if ("sign" in prepared && typeof prepared.sign === "function") {
      (prepared as { sign: (kp: typeof Keypair.prototype) => void }).sign(signerKeypair);
    }

    const sendResp = await this.server.sendTransaction(
      prepared as unknown as Parameters<typeof this.server.sendTransaction>[0],
    );

    if (sendResp.status === "ERROR") {
      throw new Error(`Transaction submission failed: ${sendResp.status}`);
    }

    let getResp = await this.server.getTransaction(sendResp.hash);
    const maxAttempts = 30;
    let attempts = 0;

    while (getResp.status === "NOT_FOUND" && attempts < maxAttempts) {
      await new Promise((r) => setTimeout(r, 1000));
      getResp = await this.server.getTransaction(sendResp.hash);
      attempts++;
    }

    if (getResp.status === "SUCCESS") {
      return {
        hash: sendResp.hash,
        ledger: getResp.ledger,
        retval: getResp.returnValue!,
      };
    }

    throw new Error(`Transaction failed with status: ${getResp.status}`);
  }

  async getConfig(): Promise<VaultConfig> {
    const retval = await this.simulateRead("get_config");
    const native = scValToNative(retval) as Record<string, unknown>;
    return {
      admins: native["admins"] as string[],
      threshold: Number(native["threshold"]),
      paused: native["paused"] as boolean,
      proposal_ttl_secs: BigInt(native["proposal_ttl_secs"] as string | number | bigint),
      next_proposal_id: BigInt(native["next_proposal_id"] as string | number | bigint),
      executed_payout_count: BigInt(native["executed_payout_count"] as string | number | bigint),
    };
  }

  async hasRole(account: string, role: Role): Promise<boolean> {
    const retval = await this.simulateRead(
      "has_role",
      addressToScVal(account),
      roleToScVal(role),
    );
    return scValToNative(retval) as boolean;
  }

  async getPolicy(operator: string, asset: string): Promise<OperatorPolicy | null> {
    const retval = await this.simulateRead(
      "get_policy",
      addressToScVal(operator),
      addressToScVal(asset),
    );
    const native = scValToNative(retval);
    if (native === null || native === undefined) return null;
    const m = native as Record<string, unknown>;
    return {
      per_tx_limit: BigInt(m["per_tx_limit"] as string | number | bigint),
      window_limit: BigInt(m["window_limit"] as string | number | bigint),
      window_secs: BigInt(m["window_secs"] as string | number | bigint),
      require_allowlist: m["require_allowlist"] as boolean,
    };
  }

  async getSpendWindow(operator: string, asset: string): Promise<SpendWindow | null> {
    const retval = await this.simulateRead(
      "get_spend_window",
      addressToScVal(operator),
      addressToScVal(asset),
    );
    const native = scValToNative(retval);
    if (native === null || native === undefined) return null;
    const m = native as Record<string, unknown>;
    return {
      window_start: BigInt(m["window_start"] as string | number | bigint),
      spent_in_window: BigInt(m["spent_in_window"] as string | number | bigint),
    };
  }

  async isAllowlisted(asset: string, destination: string): Promise<boolean> {
    const retval = await this.simulateRead(
      "is_allowlisted",
      addressToScVal(asset),
      addressToScVal(destination),
    );
    return scValToNative(retval) as boolean;
  }

  async getProposal(proposalId: bigint): Promise<Proposal | null> {
    const retval = await this.simulateRead(
      "get_proposal",
      u64ToScVal(proposalId),
    );
    const native = scValToNative(retval);
    if (native === null || native === undefined) return null;
    const m = native as Record<string, unknown>;
    return {
      id: BigInt(m["id"] as string | number | bigint),
      proposer: m["proposer"] as string,
      action: m["action"] as ProposalAction,
      approvals: m["approvals"] as string[],
      created_at: BigInt(m["created_at"] as string | number | bigint),
      expires_at: BigInt(m["expires_at"] as string | number | bigint),
      executed: m["executed"] as boolean,
    };
  }

  async getExecutedPayout(payoutIdHex: string): Promise<PayoutRecord | null> {
    const retval = await this.simulateRead(
      "get_executed_payout",
      bytes32ToScVal(payoutIdHex),
    );
    const native = scValToNative(retval);
    if (native === null || native === undefined) return null;
    const m = native as Record<string, unknown>;
    return {
      kind: m["kind"] as PayoutRecord["kind"],
      asset: m["asset"] as string,
      operator: m["operator"] as string,
      destination: m["destination"] as string,
      amount: BigInt(m["amount"] as string | number | bigint),
      sub_account_id: BigInt(m["sub_account_id"] as string | number | bigint),
      executed_at: BigInt(m["executed_at"] as string | number | bigint),
    };
  }

  async payout(
    signerKeypair: typeof Keypair.prototype,
    asset: string,
    to: string,
    amount: bigint,
    subAccountId: bigint,
    payoutIdHex: string,
  ): Promise<{ hash: string; ledger: number }> {
    const result = await this.submitWrite(
      signerKeypair,
      "payout",
      addressToScVal(signerKeypair.publicKey()),
      addressToScVal(asset),
      addressToScVal(to),
      i128ToScVal(amount),
      u64ToScVal(subAccountId),
      bytes32ToScVal(payoutIdHex),
    );
    return { hash: result.hash, ledger: result.ledger };
  }

  async sweep(
    signerKeypair: typeof Keypair.prototype,
    asset: string,
    to: string,
    amount: bigint,
    payoutIdHex: string,
  ): Promise<{ hash: string; ledger: number }> {
    const result = await this.submitWrite(
      signerKeypair,
      "sweep",
      addressToScVal(signerKeypair.publicKey()),
      addressToScVal(asset),
      addressToScVal(to),
      i128ToScVal(amount),
      bytes32ToScVal(payoutIdHex),
    );
    return { hash: result.hash, ledger: result.ledger };
  }

  async pause(
    signerKeypair: typeof Keypair.prototype,
  ): Promise<{ hash: string; ledger: number }> {
    const result = await this.submitWrite(
      signerKeypair,
      "pause",
      addressToScVal(signerKeypair.publicKey()),
    );
    return { hash: result.hash, ledger: result.ledger };
  }

  async proposeAction(
    signerKeypair: typeof Keypair.prototype,
    action: ProposalAction,
  ): Promise<{ hash: string; ledger: number; proposalId: bigint }> {
    const result = await this.submitWrite(
      signerKeypair,
      "propose_action",
      addressToScVal(signerKeypair.publicKey()),
      proposalActionToScVal(action),
    );
    const proposalId = BigInt(scValToNative(result.retval) as string | number | bigint);
    return { hash: result.hash, ledger: result.ledger, proposalId };
  }

  async approveProposal(
    signerKeypair: typeof Keypair.prototype,
    proposalId: bigint,
  ): Promise<{ hash: string; ledger: number; approvalCount: number }> {
    const result = await this.submitWrite(
      signerKeypair,
      "approve_proposal",
      addressToScVal(signerKeypair.publicKey()),
      u64ToScVal(proposalId),
    );
    const approvalCount = Number(scValToNative(result.retval) as string | number);
    return { hash: result.hash, ledger: result.ledger, approvalCount };
  }

  async executeProposal(
    signerKeypair: typeof Keypair.prototype,
    proposalId: bigint,
  ): Promise<{ hash: string; ledger: number }> {
    const result = await this.submitWrite(
      signerKeypair,
      "execute_proposal",
      addressToScVal(signerKeypair.publicKey()),
      u64ToScVal(proposalId),
    );
    return { hash: result.hash, ledger: result.ledger };
  }

  async pruneProposal(proposalId: bigint): Promise<{ hash: string; ledger: number }> {
    const kp = Keypair.random();
    const result = await this.submitWrite(
      kp,
      "prune_proposal",
      u64ToScVal(proposalId),
    );
    return { hash: result.hash, ledger: result.ledger };
  }

  async bumpInstanceTtl(): Promise<{ hash: string; ledger: number }> {
    const kp = Keypair.random();
    const result = await this.submitWrite(kp, "bump_instance_ttl");
    return { hash: result.hash, ledger: result.ledger };
  }

  async bumpPayoutTtl(payoutIdHex: string): Promise<{ hash: string; ledger: number }> {
    const kp = Keypair.random();
    const result = await this.submitWrite(
      kp,
      "bump_payout_ttl",
      bytes32ToScVal(payoutIdHex),
    );
    return { hash: result.hash, ledger: result.ledger };
  }

  async getVaultSacBalance(sacContractId: string): Promise<bigint> {
    const asset = new Contract(sacContractId);
    const account = new Account(SIMULATION_SOURCE_PUBLIC_KEY, "0");
    const tx = new TransactionBuilder(account, {
      fee: "100",
      networkPassphrase: this.networkPassphrase,
    })
      .addOperation(asset.call("balance", addressToScVal(this.contractId)))
      .setTimeout(30)
      .build();

    const sim = await this.server.simulateTransaction(tx);
    if (!rpc.Api.isSimulationSuccess(sim)) {
      return 0n;
    }
    const native = scValToNative(sim.result!.retval);
    return BigInt(native as string | number | bigint);
  }
}
