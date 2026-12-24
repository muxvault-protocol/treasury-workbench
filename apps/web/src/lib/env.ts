import { z } from "zod";

const MAINNET_PASSPHRASE = "Public Global Stellar Network ; September 2015";

const serverSchema = z.object({
  DATABASE_URL: z.string().min(1),
  VAULT_DEPLOYED_LEDGER: z.coerce.number().int().min(0).default(0),
  CRON_SECRET: z.string().min(1),
  DEMO_SIGNING_ENABLED: z.string().default("false"),
  DEMO_OPERATOR_SECRET: z.string().optional(),
  DEMO_FUNDER_SECRET: z.string().optional(),
});

const publicSchema = z.object({
  NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE: z.string().min(1),
  NEXT_PUBLIC_STELLAR_RPC_URL: z.string().url(),
  NEXT_PUBLIC_STELLAR_HORIZON_URL: z.string().url(),
  NEXT_PUBLIC_STELLAR_EXPLORER_URL: z.string().url(),
  NEXT_PUBLIC_VAULT_CONTRACT_ID: z.string().startsWith("C"),
  NEXT_PUBLIC_TUSDC_CONTRACT_ID: z.string().startsWith("C"),
  NEXT_PUBLIC_TUSDC_ASSET_CODE: z.string().default("tUSDC"),
  NEXT_PUBLIC_TUSDC_ISSUER: z.string().startsWith("G"),
  DEMO_ALLOWLISTED_RECIPIENT: z.string().optional(),
  DEMO_UNLISTED_RECIPIENT: z.string().optional(),
});

export type ServerEnv = z.infer<typeof serverSchema>;
export type PublicEnv = z.infer<typeof publicSchema>;

let _serverEnv: ServerEnv | null = null;
let _publicEnv: PublicEnv | null = null;

export function getServerEnv(): ServerEnv {
  if (_serverEnv) return _serverEnv;
  _serverEnv = serverSchema.parse(process.env);
  return _serverEnv;
}

export function getPublicEnv(): PublicEnv {
  if (_publicEnv) return _publicEnv;
  const env = publicSchema.parse(process.env);

  if (env.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE === MAINNET_PASSPHRASE) {
    throw new Error(
      "FATAL: NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE is set to Mainnet. " +
      "This application is strictly Testnet-only. " +
      "Set it to 'Test SDF Network ; September 2015'."
    );
  }

  _publicEnv = env;
  return _publicEnv;
}

export function isDemoEnabled(): boolean {
  return process.env["DEMO_SIGNING_ENABLED"] === "true";
}

export function isTestnet(): boolean {
  return (
    process.env["NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE"] ===
    "Test SDF Network ; September 2015"
  );
}
