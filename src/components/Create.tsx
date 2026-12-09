import { useState } from "react";
import { buildCreateAmmoraV4Launch, parseAmmoraV4LaunchCreatedReceipt } from "@ammora-protocol/sdk";
import type { Address } from "viem";
import { addrUrl, BLOCKED_CONFIG_ID, explorer, fmt, short, type Tx } from "../lib/chain";
import type { ConfigSummary } from "../lib/data";
import { launch, publicClient } from "../lib/chain";
import { describeError } from "../lib/errors";
import { useWallet } from "../lib/wallet";
import { Btn, Card, Link, Mono, Note, Pill, Row, TxLink } from "../ui";

type Created = { token: Address; curve: Address; hash: `0x${string}` };

export const Create = ({ config, onOpen }: { config: ConfigSummary; onOpen: (curve: Address) => void }) => {
  const wallet = useWallet();
  const [name, setName] = useState("Clearpad Test Token");
  const [symbol, setSymbol] = useState("CPT");
  const [uri, setUri] = useState("ipfs://example/clearpad.json");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [created, setCreated] = useState<Created>();

  const blocked = config.blocked || !config.enabled;
  const plan: Tx | undefined = (() => {
    if (!name.trim() || !symbol.trim() || !uri.trim() || blocked) return undefined;
    try {
      const tx = buildCreateAmmoraV4Launch(
        { name: name.trim(), symbol: symbol.trim(), metadataURI: uri.trim(), creatorMetadataURI: uri.trim(), tokenDecimals: config.decimals },
        config.id,
        config.poolCreationFee,
      );
      return { to: launch.factory, data: tx.data, value: tx.value };
    } catch {
      return undefined;
    }
  })();

  const run = async () => {
    if (!plan) return;
    setBusy(true);
    setError(undefined);
    try {
      const hash = await wallet.send(plan);
      const receipt = await publicClient.getTransactionReceipt({ hash });
      const parsed = parseAmmoraV4LaunchCreatedReceipt(receipt, launch.factory);
      setCreated({ token: parsed.token, curve: parsed.curve, hash });
    } catch (e) {
      setError(describeError(e, "Create launch"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Create a launch" aside={<Pill>Config #{config.id.toString()}</Pill>}>
      <p className="lead">
        The Config decides the curve, fees and graduation; this transaction only names the token. Nothing is sent until
        you review the plan below and confirm in your wallet.
      </p>

      <div className="form">
        <label>Name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={64} /></label>
        <label>Symbol<input value={symbol} onChange={(e) => setSymbol(e.target.value.toUpperCase())} maxLength={12} /></label>
        <label className="wide">Metadata URI<input value={uri} onChange={(e) => setUri(e.target.value)} /></label>
      </div>

      <div className="plan">
        <Row label="Call" value={<Mono>createLaunch</Mono>} />
        <Row label="Target" value={<Mono>{short(launch.factory)}</Mono>} />
        <Row label="Config" value={<Mono>#{config.id.toString()} · {short(config.hash)}</Mono>} />
        <Row label="Token decimals" value={config.decimals} />
        <Row label="Total supply" value={<Mono>{fmt(config.supply, config.decimals)}</Mono>} />
        <Row label="Value sent" value={<Mono>{plan?.value ? `${fmt(plan.value, 18)} ETH` : "0 ETH"}</Mono>} />
      </div>

      {blocked && (
        <Note tone="warn">
          {config.id === BLOCKED_CONFIG_ID
            ? "Config #6 is disabled and cannot fund graduation. Use Config #10."
            : `Config #${config.id.toString()} is disabled and cannot fund graduation. Pick an enabled Config.`}
        </Note>
      )}
      {!wallet.address && <Note tone="info">Connect a wallet to sign. Reads and this plan work without one.</Note>}
      {error && <Note tone="warn">{error}</Note>}

      <div className="actions">
        <Btn onClick={run} disabled={!plan || !wallet.address} busy={busy}>
          {wallet.address ? "Sign & create launch" : "Connect wallet to create"}
        </Btn>
      </div>

      {created && (
        <Note tone="ok">
          Launch created. Token <Link href={addrUrl(created.token)}><Mono>{short(created.token)}</Mono></Link> ·
          curve <Link href={addrUrl(created.curve)}><Mono>{short(created.curve)}</Mono></Link> ·{" "}
          <TxLink hash={created.hash} />{" "}
          <button className="inline" onClick={() => onOpen(created.curve)}>open the curve →</button>
        </Note>
      )}

      <p className="tiny">Explorer: {explorer}</p>
    </Card>
  );
};
