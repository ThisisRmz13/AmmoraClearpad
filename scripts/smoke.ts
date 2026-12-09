/**
 * Smoke test for the app's own read layer, run in Node against GIWA Sepolia.
 *
 *   npx tsx scripts/smoke.ts
 */
import { listConfigs, loadCard, loadCurve } from "../src/lib/data";
import { describeError } from "../src/lib/errors";
import { fmt } from "../src/lib/chain";

const check = (ok: unknown, label: string) => {
  if (!ok) throw new Error(`FAILED: ${label}`);
  console.log(`ok  ${label}`);
};

const configs = await listConfigs();
check(configs.length > 0, `listed ${configs.length} configs`);
check(configs.some((c) => c.id === 10n), "config 10 (documented graduation example) is listed");
const blocked = await loadCard(6n).catch(() => undefined);
check(!!blocked && blocked.summary.blocked && !blocked.summary.enabled, "config 6 reads blocked and disabled");

const card = await loadCard(10n);
check(card.launchSplit.creatorFee + card.launchSplit.partnerFee + card.launchSplit.protocolFeeNet === 10_000n, "fee split sums to 100%");
check(card.summary.supply === card.config.totalSupply, "card supply matches config");
console.log(`    config 10: supply ${fmt(card.config.totalSupply, card.config.tokenDecimals)}, ` +
  `graduation ${fmt(card.config.migrationQuoteThreshold, card.quote.decimals)} ${card.quote.symbol}, ` +
  `creator/partner ${card.launchSplit.creatorFee}/${card.launchSplit.partnerFee} of 10,000`);

const known = "0x5DBf2731BF5F62Db48fF01f71c1cec87A6D49384" as const;
const view = await loadCurve(known);
check(view.state.status === 2, `known curve reads status 2 (ready to graduate), got ${view.state.status}`);
check(view.progress.current > 0n, "migration progress reads a nonzero reserve");
console.log(`    status ${view.state.status}, ${fmt(view.progress.current, view.quote.decimals)} / ` +
  `${fmt(view.progress.target, view.quote.decimals)} ${view.quote.symbol} (${(view.progress.progressBps / 100).toFixed(1)}%)`);

check(
  describeError({ code: 4001, message: "User rejected the request." }, "Buy") === "Transaction cancelled.",
  "wallet rejection shows only 'Transaction cancelled.'",
);
check(
  describeError({ shortMessage: "execution reverted: InsufficientLiquidity\nstack" }, "Buy").startsWith("Buy failed: execution reverted"),
  "a revert keeps one plain line",
);
check(!describeError(new Error("boom\n    at fn"), "Sell").includes("    at"), "no stack trace leaks");

console.log("\nsmoke passed");