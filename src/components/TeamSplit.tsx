import { fmt, pct, short } from "../lib/chain";
import type { ConfigSummary } from "../lib/data";
import { previewAmmoraLaunchFeeDistribution } from "@ammora-protocol/sdk";
import { Card, Mono, Note, Row } from "../ui";

/** Reads the creator/partner ratio off the Config. Nothing here is a target or a suggestion. */
export const TeamSplit = ({ config }: { config: ConfigSummary }) => {
  const split = previewAmmoraLaunchFeeDistribution(10_000n, config.creatorShareBps, false);

  return (
    <Card title="Team fee split">
      <p className="lead">
        For Config #{config.id.toString()}, every 10,000 units of trading fee are paid as shown below. The numbers come
        from the Config: <Mono>creatorShareOfNonProtocolBps = {config.creatorShareBps.toString()}</Mono>.
      </p>
      <div className="sub">
        <Row
          label="Protocol"
          hint="fixed by the protocol fee policy"
          value={<Mono>{fmt(split.protocolFeeNet, 0)} · {pct(Number(split.protocolFeeNet))}</Mono>}
        />
        <Row
          label="Creator"
          hint="whoever launches the token"
          value={<Mono>{fmt(split.creatorFee, 0)} · {pct(Number(split.creatorFee))}</Mono>}
        />
        <Row
          label="Partner"
          hint={short(config.partner)}
          value={<Mono>{fmt(split.partnerFee, 0)} · {pct(Number(split.partnerFee))}</Mono>}
        />
        <Row label="Total" value={<Mono>10,000 · 100%</Mono>} />
      </div>
      <Note tone="info">
        The creator/partner ratio is fixed on the Config and cannot be changed at launch time. Only recipients can be
        changed.
      </Note>
    </Card>
  );
};
