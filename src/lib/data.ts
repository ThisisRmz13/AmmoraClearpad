import {
  AmmoraV4LaunchCurveClient,
  ammoraLaunchFactoryV4Abi,
  feeVaultAbi,
  getAmmoraProtocolFeePolicyV1,
  getAmmoraV4ConfigAtBlock,
  getAmmoraV4NextConfigId,
  previewAmmoraGraduatedFeeDistribution,
  previewAmmoraLaunchFeeDistribution,
} from "@ammora-protocol/sdk";
import { erc20Abi, type Address } from "viem";
import { BLOCKED_CONFIG_ID, launch, publicClient } from "./chain";

export type ConfigSummary = {
  id: bigint;
  enabled: boolean;
  blocked: boolean;
  hash: `0x${string}`;
  owner: Address;
  feeClaimer: Address;
  partner: Address;
  quote: Address;
  supply: bigint;
  decimals: number;
  poolCreationFee: bigint;
  graduationQuote: bigint;
  graduationBase: bigint;
  creatorShareBps: number;
  cliffFeeBps: number;
  segments: number;
  lockedBase: bigint;
  migrationMode: number;
};

const mapConfig = (entry: Awaited<ReturnType<typeof getAmmoraV4ConfigAtBlock>>): ConfigSummary => ({
  id: entry.configId,
  enabled: entry.enabled,
  blocked: entry.configId === BLOCKED_CONFIG_ID,
  hash: entry.configHash,
  owner: entry.identity.owner,
  feeClaimer: entry.identity.feeClaimer,
  partner: entry.config.partnerRecipient,
  quote: entry.config.quoteToken,
  supply: entry.config.totalSupply,
  decimals: entry.config.tokenDecimals,
  poolCreationFee: entry.config.poolCreationFee,
  graduationQuote: entry.config.migrationQuoteThreshold,
  graduationBase: entry.config.migrationBaseThreshold,
  creatorShareBps: entry.config.creatorShareOfNonProtocolBps,
  cliffFeeBps: entry.config.cliffFeeBps,
  segments: entry.segments.length,
  lockedBase: entry.config.lockedBaseVesting.cliffUnlockAmount
    + entry.config.lockedBaseVesting.amountPerPeriod * BigInt(entry.config.lockedBaseVesting.numberOfPeriods),
  migrationMode: entry.config.migrationMode,
});

/** Small concurrency pool: one bad Config must not blank the list. */
const pool = async <T, R>(items: T[], size: number, run: (item: T) => Promise<R>) => {
  const out: R[] = [];
  let cursor = 0;
  const workers = Array.from({ length: Math.min(size, items.length) }, async () => {
    while (cursor < items.length) {
      const item = items[cursor++];
      out.push(await run(item));
    }
  });
  await Promise.all(workers);
  return out;
};

let cached: Promise<ConfigSummary[]> | undefined;

export const listConfigs = (fresh = false) => {
  cached ??= (async () => {
    const blockNumber = await publicClient.getBlockNumber();
    const next = await getAmmoraV4NextConfigId(publicClient, launch.configRegistry, blockNumber);
    const latest = next - 1n;
    const ids = new Set<string>();
    // The newest Configs plus the two documented small testnet profiles.
    for (let i = 0n; i < 10n && latest - i > 0n; i++) ids.add((latest - i).toString());
    for (const id of [10n, 11n, 12n, 13n]) if (id < next) ids.add(id.toString());

    const entries = await pool([...ids].map(BigInt), 3, async (id) => {
      try {
        return mapConfig(await getAmmoraV4ConfigAtBlock(publicClient, launch.configRegistry, id, blockNumber));
      } catch {
        return null;
      }
    });
    return entries.filter((e): e is ConfigSummary => !!e).sort((a, b) => Number(b.id - a.id));
  })().catch((e) => {
    cached = undefined;
    throw e;
  });
  if (fresh) cached = undefined;
  return cached as Promise<ConfigSummary[]>;
};

export const feeVaultAddress = () =>
  publicClient.readContract({
    address: launch.factory,
    abi: ammoraLaunchFactoryV4Abi,
    functionName: "feeVault",
  }) as Promise<Address>;

export const tokenMeta = async (token: Address) => {
  const [decimals, symbol] = await Promise.all([
    publicClient.readContract({ address: token, abi: erc20Abi, functionName: "decimals" }).catch(() => 18),
    publicClient.readContract({ address: token, abi: erc20Abi, functionName: "symbol" }).catch(() => "TOKEN"),
  ]);
  return { decimals, symbol };
};

export const loadCard = async (id: bigint, beneficiary?: Address) => {
  const blockNumber = await publicClient.getBlockNumber();
  const entry = await getAmmoraV4ConfigAtBlock(publicClient, launch.configRegistry, id, blockNumber);
  const policy = await getAmmoraProtocolFeePolicyV1(publicClient, launch.feePolicy, blockNumber);
  const vault = await feeVaultAddress();
  const quote = await tokenMeta(entry.config.quoteToken);
  const claimable =
    beneficiary &&
    ((await publicClient.readContract({
      address: vault,
      abi: feeVaultAbi,
      functionName: "claimable",
      args: [entry.config.quoteToken, beneficiary],
      blockNumber,
    })) as bigint);

  const illustrative = 10_000n;
  return {
    blockNumber,
    config: entry.config,
    segments: entry.segments,
    summary: mapConfig(entry),
    policy,
    vault,
    quote,
    claimable: claimable ?? 0n,
    launchSplit: previewAmmoraLaunchFeeDistribution(illustrative, entry.config.creatorShareOfNonProtocolBps, false),
    launchSplitReferral: previewAmmoraLaunchFeeDistribution(illustrative, entry.config.creatorShareOfNonProtocolBps, true),
    graduatedSplit: previewAmmoraGraduatedFeeDistribution(illustrative, entry.config.postMigrationCompoundingFeeBps, false),
  };
};

export type Card = Awaited<ReturnType<typeof loadCard>>;

export const curveClient = (curve: Address) =>
  new AmmoraV4LaunchCurveClient(publicClient, curve, {
    launchFactory: launch.factory,
    feePolicy: launch.feePolicy,
  });

export const loadCurve = async (curve: Address) => {
  const blockNumber = await publicClient.getBlockNumber();
  const sdk = curveClient(curve);
  const state = await sdk.getStateAtBlock(blockNumber);
  const progress = await sdk.getMigrationProgressAtBlock(blockNumber);
  const [base, quote] = await Promise.all([tokenMeta(state.baseToken), tokenMeta(state.quoteToken)]);
  return { blockNumber, state, progress, base, quote };
};

export type CurveView = Awaited<ReturnType<typeof loadCurve>>;

export const quoteSwap = async (curve: Address, amountIn: bigint, baseForQuote: boolean) => {
  const blockNumber = await publicClient.getBlockNumber();
  return curveClient(curve).quoteExactInputAtBlock(amountIn, baseForQuote, blockNumber);
};

export const STATUS = ["Active", "Active", "Ready to graduate", "Graduated"] as const;
