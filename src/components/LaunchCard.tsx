import { fmt, pct, short, addrUrl, BLOCKED_CONFIG_ID } from "../lib/chain";
import type { Card as CardData } from "../lib/data";
import { Card, Note, Pill, Row, Link, Mono } from "../ui";

const SCHED = ["Static", "Linear", "Exponential"];

export const LaunchCard = ({ data }: { data: CardData }) => {
  const c = data.config;
  const s = data.summary;
  const partnerBps = 10_000 - c.creatorShareOfNonProtocolBps;
  const lockedBps = Number((s.lockedBase * 10_000n) / (c.totalSupply || 1n));
  const vesting = c.lockedBaseVesting;
  const hasVesting = s.lockedBase > 0n && vesting.numberOfPeriods > 0;

  return (
    <Card
      title={`Launch card — Config #${s.id}`}
      aside={s.blocked ? <Pill tone="warn">blocked</Pill> : s.enabled ? <Pill tone="ok">enabled</Pill> : <Pill tone="muted">disabled</Pill>}
      tone={s.blocked ? "warn" : undefined}
    >
      {s.blocked && (
        <Note tone="warn">
          {s.id === BLOCKED_CONFIG_ID
            ? "Config #6 is disabled and cannot fund graduation. Use Config #10."
            : `Config #${s.id.toString()} is disabled and cannot fund graduation. Pick an enabled Config.`}
        </Note>
      )}

      <div className="grid2">
        <Row label="Total supply" hint="base tokens, immutable" value={<Mono>{fmt(c.totalSupply, c.tokenDecimals)}</Mono>} />
        <Row label="Decimals" value={c.tokenDecimals} />
        <Row
          label="Curve"
          hint="segments define the whole price path"
          value={`${s.segments} segment${s.segments === 1 ? "" : "s"}`}
        />
        <Row
          label="Vesting"
          hint={hasVesting ? `${pct(lockedBps)} of supply, not tradable at launch` : "none"}
          value={hasVesting ? `${fmt(s.lockedBase, c.tokenDecimals)} tokens` : "none"}
        />
      </div>

      {hasVesting && (
        <div className="sub">
          <Row
            label="Vesting schedule"
            value={`${vesting.numberOfPeriods} periods · ${vesting.frequency}s apart · ${Number(vesting.cliffDuration)}s cliff`}
          />
          <Row label="Unlocked at cliff" value={<Mono>{fmt(vesting.cliffUnlockAmount, c.tokenDecimals)}</Mono>} />
          <Row label="Per period" value={<Mono>{fmt(vesting.amountPerPeriod, c.tokenDecimals)}</Mono>} />
        </div>
      )}

      <h3>Graduation</h3>
      <div className="sub">
        <Row
          label="Quote threshold"
          hint="raised before the curve graduates"
          value={<Mono>{fmt(c.migrationQuoteThreshold, data.quote.decimals)} {data.quote.symbol}</Mono>}
        />
        <Row
          label="Base threshold"
          hint={c.migrationBaseThreshold === 0n ? "zero: inventory is derived from the migration math" : "reserved tokens required"}
          value={<Mono>{fmt(c.migrationBaseThreshold, c.tokenDecimals)}</Mono>}
        />
        <Row label="Destination" value={c.migrationMode === 0 ? "Concentrated pool (ARL)" : "Compounding pool (ARL)"} />
      </div>

      <h3>Fee table</h3>
      <div className="sub">
        <Row label="Trading fee at launch" value={<Mono>{pct(c.cliffFeeBps)}</Mono>} />
        <Row
          label="Fee schedule"
          hint={`${c.feeNumberOfPeriods} periods, ${c.feePeriodFrequency}s, −${pct(c.feeReductionFactorBps)} each`}
          value={SCHED[c.feeSchedulerMode] ?? "Static"}
        />
        <Row label="Dynamic fee" value={c.dynamicFeeEnabled ? "on" : "off"} />
        <Row label="Rate limiter" value={c.rateLimiterEnabled ? `on · +${pct(c.rateLimiterFeeIncrementBps)}` : "off"} />
      </div>

      <h3>Who the fee reaches</h3>
      <p className="lead">
        Of every 10,000 units of trading fee, the protocol takes {pct(data.policy.protocolTradingFeeShareBps)}.
        The rest is split {pct(c.creatorShareOfNonProtocolBps)} / {pct(partnerBps)} between the token creator and the
        partner recipient.
      </p>
      <table className="fee">
        <thead>
          <tr><th>Recipient</th><th>Share of fee</th><th>Address</th></tr>
        </thead>
        <tbody>
          <tr><td>Protocol</td><td>{pct(data.policy.protocolTradingFeeShareBps)}</td><td><Mono>{short(data.policy.protocolTreasury)}</Mono></td></tr>
          <tr><td>Creator (whoever launches)</td><td>{pct(Number(data.launchSplit.creatorFee))}</td><td>set when the launch is created</td></tr>
          <tr><td>Partner</td><td>{pct(Number(data.launchSplit.partnerFee))}</td><td><Mono>{short(c.partnerRecipient)}</Mono></td></tr>
          <tr>
            <td>Referral (only if used)</td>
            <td>{pct(Number(data.launchSplitReferral.referralFee))}</td>
            <td>paid out of the protocol share</td>
          </tr>
        </tbody>
      </table>

      <h3>After graduation</h3>
      <div className="sub">
        <Row label="Migration fee" value={<Mono>{pct(c.migrationQuoteFeeBps)}</Mono>} />
        <Row label="Creator's cut of it" value={<Mono>{pct(c.creatorMigrationFeeShareBps)}</Mono>} />
        <Row
          label="LP positions"
          hint="locked at graduation"
          value={`partner ${pct(c.liquidityDistribution.partnerUnlockedBps)} unlocked / ${pct(c.liquidityDistribution.partnerPermanentLockedBps)} locked · creator ${pct(c.liquidityDistribution.creatorPermanentLockedBps)} locked`}
        />
        <Row
          label="Post-graduation fee"
          hint="paid to LPs, not directly to creators"
          value={<Mono>{pct(c.postMigrationFeeBps)}</Mono>}
        />
        <Row label="Creator fees after graduation" value="accrue inside the creator LP position" />
      </div>

      <div className="foot">
        <Row label="Config hash" value={<Mono>{short(s.hash)}</Mono>} />
        <Row
          label="Fee claimer"
          value={<Link href={addrUrl(s.feeClaimer)}><Mono>{short(s.feeClaimer)}</Mono></Link>}
        />
        <Row label="Read at block" value={<Mono>{data.blockNumber.toString()}</Mono>} />
      </div>
    </Card>
  );
};
