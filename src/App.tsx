import { useEffect, useMemo, useRef, useState } from "react";
import type { Address } from "viem";
import { chain, fmt, pct, short, addrUrl } from "./lib/chain";
import { listConfigs, loadCard, type Card as CardData, type ConfigSummary } from "./lib/data";
import { useWallet } from "./lib/wallet";
import { describeError } from "./lib/errors";
import { LaunchCard } from "./components/LaunchCard";
import { Create } from "./components/Create";
import { TeamSplit } from "./components/TeamSplit";
import { Curve } from "./components/Curve";
import { Fees } from "./components/Fees";
import { Btn, Card, Link, Mono, Note, Pill } from "./ui";

type Tab = "launch" | "build" | "trade" | "fees";

export default function App() {
  const wallet = useWallet();
  const [tab, setTab] = useState<Tab>("launch");
  const [configs, setConfigs] = useState<ConfigSummary[]>();
  const [error, setError] = useState<string>();
  const [selected, setSelected] = useState<bigint>();
  const [card, setCard] = useState<CardData>();
  const [cardError, setCardError] = useState<string>();
  const [curveInput, setCurveInput] = useState("");
  const [curve, setCurve] = useState<Address>();
  const [listOpen, setListOpen] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listConfigs()
      .then((items) => {
        setConfigs(items);
        setSelected((current) => current ?? items.find((i) => i.id === 10n)?.id ?? items.find((i) => !i.blocked && i.enabled)?.id ?? items[0]?.id);
      })
      .catch((e) => setError(describeError(e, "Reading Configs")));
  }, []);

  useEffect(() => {
    if (selected === undefined) return;
    let stale = false;
    setCard(undefined);
    setCardError(undefined);
    loadCard(selected, wallet.address)
      .then((data) => { if (!stale) setCard(data); })
      .catch((e) => { if (!stale) setCardError(describeError(e, "Reading the launch card")); });
    return () => { stale = true; };
  }, [selected, wallet.address]);

  const summary = useMemo(() => configs?.find((c) => c.id === selected), [configs, selected]);

  useEffect(() => {
    if (!listOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setListOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [listOpen]);

  // On phones the list is a drawer: close it, then bring the launch card into view.
  const selectConfig = (id: bigint) => {
    setSelected(id);
    setListOpen(false);
    if (window.matchMedia("(max-width: 900px)").matches) {
      requestAnimationFrame(() => cardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
  };

  const openCurve = (value: string) => {
    const value2 = value.trim();
    if (!/^0x[0-9a-fA-F]{40}$/.test(value2)) {
      setCurveInput(value2);
      return;
    }
    setCurve(value2 as Address);
    setTab("trade");
  };

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <span className="dot" />
          <div>
            <strong>Clearpad</strong>
            <small>see the launch before you buy · Giwa Sepolia</small>
          </div>
        </div>
        <div className="wallet">
          {wallet.address ? (
            <>
              <Link href={addrUrl(wallet.address)}><Mono>{short(wallet.address)}</Mono></Link>
              {wallet.chainId !== chain.id && <Pill tone="warn">chain {wallet.chainId}</Pill>}
              <Btn kind="ghost" onClick={wallet.disconnect}>Disconnect</Btn>
            </>
          ) : (
            <Btn kind="ghost" onClick={() => void wallet.connect().catch((e) => setError((e as Error).message))}>
              {wallet.available ? "Connect wallet" : "Read-only"}
            </Btn>
          )}
        </div>
      </header>

      <nav className="tabs">
        {([["launch", "Launch"], ["build", "Build"], ["trade", "Trade"], ["fees", "Fees"]] as [Tab, string][]).map(([id, label]) => (
          <button key={id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>{label}</button>
        ))}
      </nav>

      {error && <Note tone="warn">{error}</Note>}

      {tab === "launch" && (
        <>
          <button
            className="configs-toggle"
            aria-expanded={listOpen}
            aria-controls="configs"
            onClick={() => setListOpen((open) => !open)}
          >
            <span>{listOpen ? "Close configs" : `Launch Configs · ${summary ? `#${summary.id}` : "…"}`}</span>
            <span aria-hidden="true">{listOpen ? "✕" : "☰"}</span>
          </button>
          {listOpen && <div className="configs-scrim" onClick={() => setListOpen(false)} />}
          <div className="split">
            <div id="configs" className={`stack configs-col${listOpen ? " open" : ""}`}>
              <button className="drawer-close" onClick={() => setListOpen(false)}>✕ Close</button>
              <Card title="Launch Configs" aside={<Pill tone="muted">{configs ? `${configs.length} shown` : "…"}</Pill>}>
                {!configs && <Note tone="info">Reading the Config registry…</Note>}
                <div className="configs">
                  {configs?.map((c) => (
                    <button
                      key={c.id.toString()}
                      className={`config${c.id === selected ? " on" : ""}`}
                      onClick={() => selectConfig(c.id)}
                    >
                      <span className="config-id">#{c.id.toString()}</span>
                      <span className="config-meta">
                        <Mono>{fmt(c.graduationQuote, 18)}</Mono> to graduate · creator {pct(c.creatorShareBps)}
                      </span>
                      <span className="config-tags">
                        {c.blocked ? <Pill tone="warn">blocked</Pill> : c.enabled ? <Pill tone="ok">enabled</Pill> : <Pill tone="muted">disabled</Pill>}
                        {c.migrationMode === 0 ? <Pill tone="muted">concentrated</Pill> : <Pill tone="muted">compounding</Pill>}
                      </span>
                    </button>
                  ))}
                </div>
                <p className="tiny">
                  Config #6 is disabled and cannot fund graduation. Use Config #10. Everything on this page is read live
                  from the registry and fee policy.
                </p>
              </Card>
            </div>

            <div className="stack launch-card-col" ref={cardRef}>
              {cardError && <Note tone="warn">{cardError}</Note>}
              {!card && !cardError && <Card title="Launch card"><Note tone="info">Loading the selected Config…</Note></Card>}
              {card && <LaunchCard data={card} />}
            </div>
          </div>
        </>
      )}

      {tab === "build" && (
        <div className="narrow">
          {summary ? (
            <>
              <TeamSplit config={summary} />
              <Create config={summary} onOpen={(c) => { setCurve(c); setTab("trade"); }} />
            </>
          ) : <Card title="Build"><Note tone="info">Pick a Config on the Launch tab first.</Note></Card>}
        </div>
      )}

      {tab === "trade" && (
        <div className="narrow">
          <Card title="Open a curve">
            <div className="form">
              <label className="wide">
                Curve address
                <input value={curveInput} onChange={(e) => setCurveInput(e.target.value)} placeholder="0x…" />
              </label>
            </div>
            <div className="actions">
              <Btn onClick={() => openCurve(curveInput)} disabled={!/^0x[0-9a-fA-F]{40}$/.test(curveInput.trim())}>Open</Btn>
            </div>
          </Card>
          {curve && (
            <Curve
              curve={curve}
              onInspectConfig={(id) => { setSelected(id); setTab("launch"); }}
            />
          )}
        </div>
      )}

      {tab === "fees" && (
        <div className="narrow">
          <Fees
            quoteToken={(card?.config.quoteToken ?? "0x4200000000000000000000000000000000000006") as `0x${string}`}
            protocolShareBps={card?.policy.protocolTradingFeeShareBps}
          />
        </div>
      )}

      <footer className="page-foot">
        <span>
          Ammora SDK {`0.3.9`} · chain {chain.id} · testnet only
        </span>
        <span>
          built by <a href="https://x.com/0xmratoz" target="_blank" rel="noreferrer">@0xmratoz</a>
          {" · "}
          <a href="https://docs.ammora.org/" target="_blank" rel="noreferrer">docs</a>
          {" · "}
          <a href="https://ammora.org/builders" target="_blank" rel="noreferrer">builders</a>
        </span>
      </footer>
    </div>
  );
}
