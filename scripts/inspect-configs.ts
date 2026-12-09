/**
 * Read-only audit of GIWA Sepolia launch Configs: which ones are enabled, what
 * they charge, where fees go, and whether they are blocked for new launches.
 *
 *   npm run inspect
 */
import "dotenv/config";
import { createPublicClient, custom, defineChain, http, type PublicClient, type Transport } from "viem";
import {
  giwaSepoliaAutoRoute,
  giwaSepoliaAutoRouteDeployment as deployment,
  resolveAmmoraFinalizedHead,
  verifyAmmoraV4CoreAtBlock,
  getAmmoraV4NextConfigId,
  getAmmoraV4ConfigAtBlock,
} from "@ammora-protocol/sdk";

// Documented as unusable for new launches: config 6 on this registry under-allocated
// graduation inventory. See docs.ammora.org/ai/launchpad-graduation-safety.md.
const BLOCKED = { registry: "0x6d043014972b87406C4757a5f2d655A24e0b0aF9", configId: 6n };

const paced = (url: string, intervalMs = 600): Transport => {
  let tail: Promise<unknown> = Promise.resolve();
  let nextStart = 0;
  return (params) => {
    const base = http(url, { retryCount: 0 })(params);
    return custom({
      request: (args) => {
        const result = tail.then(async () => {
          await new Promise((r) => setTimeout(r, Math.max(0, nextStart - Date.now())));
          try {
            return await base.request(args);
          } finally {
            nextStart = Date.now() + intervalMs;
          }
        });
        tail = result.catch(() => undefined);
        return result;
      },
    }, { retryCount: 0 })(params);
  };
};

const rpcUrl = process.env.AMMORA_RPC_URL?.trim() || deployment.chain.rpcUrls[0];
if (!rpcUrl) throw new Error("no RPC in catalog; set AMMORA_RPC_URL");
const chain = defineChain({
  id: deployment.chain.id,
  name: deployment.chain.name,
  nativeCurrency: deployment.chain.nativeCurrency,
  rpcUrls: { default: { http: [rpcUrl] } },
});
const client: PublicClient = createPublicClient({ chain, transport: paced(rpcUrl) });

const launch = deployment.contracts.launch;
const blockNumber = await resolveAmmoraFinalizedHead([client], giwaSepoliaAutoRoute.finality);
await verifyAmmoraV4CoreAtBlock(
  client,
  {
    configRegistry: launch.configRegistry,
    launchFactory: launch.factory,
    graduationAdapter: launch.graduationAdapter,
    feePolicy: launch.feePolicy,
  },
  blockNumber,
);

const next = await getAmmoraV4NextConfigId(client, launch.configRegistry, blockNumber);
const limit = Number(process.argv[2] ?? "20");
const count = Number(next - 1n < BigInt(limit) ? next - 1n : BigInt(limit));

const rows = [];
for (let id = 1; id <= count; id++) {
  const entry = await getAmmoraV4ConfigAtBlock(client, launch.configRegistry, BigInt(id), blockNumber);
  const c = entry.config;
  rows.push({
    id,
    enabled: entry.enabled,
    blocked: entry.configId === BLOCKED.configId && launch.configRegistry.toLowerCase() === BLOCKED.registry.toLowerCase(),
    owner: entry.identity.owner,
    feeClaimer: entry.identity.feeClaimer,
    partner: c.partnerRecipient,
    quote: c.quoteToken,
    supply: c.totalSupply.toString(),
    decimals: c.tokenDecimals,
    graduationQuote: c.migrationQuoteThreshold.toString(),
    graduationBase: c.migrationBaseThreshold.toString(),
    creatorShareOfNonProtocolBps: c.creatorShareOfNonProtocolBps,
    cliffFeeBps: c.cliffFeeBps,
    migrationMode: c.migrationMode,
    lockedBase: entry.config.lockedBaseVesting.cliffUnlockAmount
      + entry.config.lockedBaseVesting.amountPerPeriod * BigInt(entry.config.lockedBaseVesting.numberOfPeriods),
    segments: entry.segments.length,
  });
  if (id < count) await new Promise((r) => setTimeout(r, 1000));
}

console.log(
  JSON.stringify(
    {
      chainId: chain.id,
      registry: launch.configRegistry,
      factory: launch.factory,
      blockNumber: blockNumber.toString(),
      nextConfigId: next.toString(),
      configs: rows,
    },
    null,
    2,
  ),
);
