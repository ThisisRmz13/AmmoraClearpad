import { useCallback, useEffect, useState } from "react";
import { buildClaimFeeVault, feeVaultAbi } from "@ammora-protocol/sdk";
import { addrUrl, fmt, pct, short } from "../lib/chain";
import { feeVaultAddress, tokenMeta } from "../lib/data";
import { launch, publicClient } from "../lib/chain";
import { describeError } from "../lib/errors";
import { useWallet } from "../lib/wallet";
import { Btn, Card, Link, Mono, Note, Row, TxLink } from "../ui";

export const Fees = ({ quoteToken, protocolShareBps }: { quoteToken: `0x${string}`; protocolShareBps?: number }) => {
  const wallet = useWallet();
  const nonProtocolBps = protocolShareBps === undefined ? undefined : 10000 - protocolShareBps;
  const [vault, setVault] = useState<`0x${string}`>();
  const [meta, setMeta] = useState<{ decimals: number; symbol: string }>();
  const [owed, setOwed] = useState<bigint>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [hash, setHash] = useState<`0x${string}`>();

  const read = useCallback(async () => {
    const v = await feeVaultAddress();
    setVault(v);
    setMeta(await tokenMeta(quoteToken));
    if (!wallet.address) {
      setOwed(undefined);
      return;
    }
    setOwed(
      (await publicClient.readContract({
        address: v, abi: feeVaultAbi, functionName: "claimable", args: [quoteToken, wallet.address],
      })) as bigint,
    );
  }, [quoteToken, wallet.address]);

  useEffect(() => {
    void read().catch((e) => setError(describeError(e, "Reading fees")));
  }, [read]);

  const claim = async () => {
    if (!wallet.address) return;
    setBusy(true);
    setError(undefined);
    try {
      const tx = buildClaimFeeVault(quoteToken, wallet.address);
      const sent = await wallet.send({ to: (vault ?? (await feeVaultAddress())) as `0x${string}`, data: tx.data });
      setHash(sent);
      await read();
    } catch (e) {
      setError(describeError(e, "Claim"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <Card title="Fees you earned">
        <p className="lead">
          Creator and partner fees from every launch on this factory settle in one vault, keyed by fee asset rather than
          by launch. You sign only for your own entitlement.
        </p>
        <div className="sub">
          <Row label="Fee vault" value={vault ? <Link href={addrUrl(vault)}><Mono>{short(vault)}</Mono></Link> : "—"} />
          <Row label="Factory" value={<Mono>{short(launch.factory)}</Mono>} />
          <Row label="Fee asset" value={<Mono>{meta?.symbol ?? "…"}</Mono>} />
          <Row label="Beneficiary" value={wallet.address ? <Mono>{short(wallet.address)}</Mono> : "connect a wallet"} />
          <Row
            label="Claimable"
            hint="accrued from trades, not a promise of future volume"
            value={
              <Mono>
                {owed === undefined ? "—" : `${fmt(owed, meta?.decimals ?? 18)} ${meta?.symbol ?? ""}`}
              </Mono>
            }
          />
        </div>

        {!wallet.address && <Note tone="info">Connect a wallet to see your own balance. Reads need no key.</Note>}
        {wallet.address && owed === 0n && <Note tone="info">Nothing has settled to this address yet — claim would only cost gas.</Note>}
        {error && <Note tone="warn">{error}</Note>}
        {hash && <Note tone="ok">Claim confirmed. <TxLink hash={hash} /></Note>}

        <div className="actions">
          <Btn onClick={claim} disabled={!wallet.address || !owed} busy={busy}>Claim</Btn>
          <Btn kind="ghost" onClick={() => void read()}>Refresh</Btn>
        </div>
      </Card>

      <Card title="Where the money comes from">
        <ul className="list">
          <li>Every curve trade pays a fee; {""}
            <Mono>{nonProtocolBps === undefined ? "…" : pct(nonProtocolBps)}</Mono> of it is split between the token creator and the Config's partner
            recipient. The protocol takes the rest.</li>
          <li>After graduation, creator fees are paid through the creator's LP position instead of directly.</li>
          <li>The amounts above are read from the vault at the latest block. A trade only counts once it is mined.</li>
        </ul>
      </Card>
    </div>
  );
};
