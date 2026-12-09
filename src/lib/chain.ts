import { createPublicClient, defineChain, http, type Address } from "viem";
import { giwaSepoliaAutoRouteDeployment as deployment } from "@ammora-protocol/sdk";

export const launch = deployment.contracts.launch;
export const chain = defineChain({
  id: deployment.chain.id,
  name: deployment.chain.name,
  nativeCurrency: deployment.chain.nativeCurrency,
  rpcUrls: { default: { http: [import.meta.env?.VITE_RPC_URL || deployment.chain.rpcUrls[0]] } },
  blockExplorers: { default: { name: "Explorer", url: deployment.chain.blockExplorerUrl } },
});

export const publicClient = createPublicClient({
  chain,
  transport: http(chain.rpcUrls.default.http[0], { retryCount: 4, retryDelay: 500 }),
});

export const explorer = deployment.chain.blockExplorerUrl;

/** Unusable for new launches: its graduation inventory is short. */
export const BLOCKED_CONFIG_ID = 6n;

export const short = (a?: string) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "—");

/** Raw units to a readable amount. Truncates; never rounds money up. */
export const fmt = (value: bigint, decimals: number, max = 6) => {
  const base = 10n ** BigInt(decimals);
  const whole = value / base;
  const rest = (value % base).toString().padStart(decimals, "0").slice(0, max).replace(/0+$/, "");
  const w = whole.toLocaleString("en-US");
  return rest ? `${w}.${rest}` : w;
};

export const pct = (bps: number) => `${(bps / 100).toFixed(bps % 100 === 0 ? 0 : 2)}%`;

export const txUrl = (hash: string) => `${explorer}/tx/${hash}`;
export const addrUrl = (a: string) => `${explorer}/address/${a}`;

export const same = (a?: string, b?: string) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

export type Tx = { to: Address; data: `0x${string}`; value?: bigint };
