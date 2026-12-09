import { useEffect, useMemo, useState } from "react";
import { parseUnits, type Address } from "viem";
import { addrUrl, fmt, short } from "../lib/chain";
import { STATUS, curveClient, loadCurve, quoteSwap, type CurveView } from "../lib/data";
import { describeError } from "../lib/errors";
import { useWallet } from "../lib/wallet";
import { Btn, Card, Link, Mono, Note, Pill, Row, TxLink } from "../ui";

type Props = { curve: Address; onInspectConfig: (id: bigint) => void };

export const Curve = ({ curve, onInspectConfig }: Props) => {
  const wallet = useWallet();
  const [view, setView] = useState<CurveView>();
  const [error, setError] = useState<string>();
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [amount, setAmount] = useState("0");
  const [slippage, setSlippage] = useState(1);
  const [quote, setQuote] = useState<{ amountOut: bigint; fee: bigint; amountLeft: bigint }>();
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<`0x${string}`>();

  const refresh = () =>
    loadCurve(curve)
      .then((v) => {
        setView(v);
        setError(undefined);
      })
      .catch((e) => setError(describeError(e, "Reading the curve")));

  useEffect(() => {
    setView(undefined);
    setQuote(undefined);
    void refresh();
  }, [curve]);

  const decimalsIn = side === "buy" ? view?.quote.decimals : view?.base.decimals;
  const amountIn = useMemo(() => {
    try {
      return decimalsIn !== undefined && amount ? parseUnits(amount, decimalsIn) : 0n;
    } catch {
      return 0n;
    }
  }, [amount, decimalsIn]);

  const preview = async () => {
    if (!amountIn) return;
    setError(undefined);
    try {
      const q = await quoteSwap(curve, amountIn, side === "sell");
      setQuote(q);
    } catch (e) {
      setQuote(undefined);
      setError(describeError(e, "Quote"));
    }
  };

  const trade = async () => {
    if (!view || !wallet.address || !amountIn) return;
    setBusy(true);
    setError(undefined);
    try {
      const sdk = curveClient(curve);
      const plan = await sdk.planSwapExactInput({
        includedAmountIn: amountIn,
        baseForQuote: side === "sell",
        allowPartialFill: false,
        slippageBps: Math.round(slippage * 100),
        recipient: wallet.address,
        deadline: BigInt(Math.floor(Date.now() / 1000) + 20 * 60),
      });
      await wallet.approve(plan.approvalRequirement.token, plan.approvalRequirement.spender, plan.approvalRequirement.amount);
      const hash = await wallet.send(plan.transaction);
      setLast(hash);
      setQuote(undefined);
      await refresh();
    } catch (e) {
      setError(describeError(e, side === "buy" ? "Buy" : "Sell"));
    } finally {
      setBusy(false);
    }
  };

  const graduate = async () => {
    if (!view) return;
    setBusy(true);
    setError(undefined);
    try {
      const plan = await curveClient(curve).planMigrateAtBlock(view.blockNumber);
      const hash = await wallet.send(plan.transaction);
      setLast(hash);
      await refresh();
    } catch (e) {
      setError(describeError(e, "Graduation"));
    } finally {
      setBusy(false);
    }
  };

  if (!view) {
    return (
      <Card title="Curve">
        {error ? <Note tone="warn">{error}</Note> : <Note tone="info">Reading the curve…</Note>}
      </Card>
    );
  }

  const { state, progress, base, quote: quoteToken } = view;
  const graduated = state.status === 3;
  const ready = state.status === 2;
  const outToken = side === "buy" ? base : quoteToken;
  const minOut = quote ? (quote.amountOut * BigInt(10_000 - Math.round(slippage * 100))) / 10_000n : 0n;

  return (
    <div className="stack">
      <Card
        title="Curve"
        aside={graduated ? <Pill tone="ok">graduated</Pill> : ready ? <Pill tone="warn">ready to graduate</Pill> : <Pill>active</Pill>}
      >
        <div className="grid2">
          <Row label="Base token" value={<Link href={addrUrl(state.baseToken)}><Mono>{short(state.baseToken)}</Mono></Link>} />
          <Row label="Quote token" value={<Mono>{quoteToken.symbol}</Mono>} />
          <Row label="Creator" value={<Mono>{short(state.creator)}</Mono>} />
          <Row label="Current fee" value={<Mono>{(state.currentFeeBps / 100).toFixed(2)}%</Mono>} />
          <Row label="Base reserve" value={<Mono>{fmt(state.baseReserve, base.decimals)}</Mono>} />
          <Row label="Quote reserve" value={<Mono>{fmt(state.quoteReserve, quoteToken.decimals)} {quoteToken.symbol}</Mono>} />
        </div>

        <div className="progress">
          <div className="progress-bar">
            <span style={{ width: `${Math.min(100, progress.progressBps / 100)}%` }} />
          </div>
          <div className="progress-meta">
            <span>
              {fmt(progress.current, quoteToken.decimals)} / {fmt(progress.target, quoteToken.decimals)} {quoteToken.symbol}
            </span>
            <span>{(progress.progressBps / 100).toFixed(1)}% to graduation</span>
          </div>
          <p className="tiny">Sale supply is read from the curve itself, not from the Config.</p>
        </div>

        {graduated ? (
          <Note tone="ok">
            Graduated to pool <Link href={addrUrl(state.canonicalPool)}><Mono>{short(state.canonicalPool)}</Mono></Link>.
            Trading continues there; creator fees accrue inside the creator LP position.
          </Note>
        ) : ready ? (
          <>
            <Note tone="ok">The threshold is reached. Migration is permissionless — anyone can run it.</Note>
            <div className="actions">
              <Btn onClick={graduate} disabled={!wallet.address} busy={busy}>Graduate</Btn>
            </div>
          </>
        ) : (
          <Note tone="info">{STATUS[state.status] ?? "Active"} — buys move the curve toward the threshold.</Note>
        )}
      </Card>

      {!graduated && (
        <Card title="Trade">
          <div className="seg">
            <button className={side === "buy" ? "on" : ""} onClick={() => { setSide("buy"); setQuote(undefined); }}>Buy</button>
            <button className={side === "sell" ? "on" : ""} onClick={() => { setSide("sell"); setQuote(undefined); }}>Sell</button>
          </div>

          <div className="form">
            <label>
              Pay ({side === "buy" ? quoteToken.symbol : base.symbol})
              <input value={amount} onChange={(e) => { setAmount(e.target.value); setQuote(undefined); }} inputMode="decimal" />
            </label>
            <label>
              Max slippage (%)
              <input value={slippage} onChange={(e) => setSlippage(Number(e.target.value) || 0)} inputMode="decimal" />
            </label>
          </div>

          <div className="actions">
            <Btn kind="ghost" onClick={preview} disabled={!amountIn}>Preview quote</Btn>
            <Btn onClick={trade} disabled={!wallet.address || !amountIn || !quote} busy={busy}>
              {wallet.address ? (side === "buy" ? "Sign & buy" : "Sign & sell") : "Connect wallet to trade"}
            </Btn>
          </div>

          <p className="tiny">
            Nothing is signed by a preview. The quote is read from the curve at the latest block; the wallet simulation is
            the final check.
          </p>
        </Card>
      )}

      {quote && (
        <Card title="Transaction plan">
          <Row label="You pay" value={<Mono>{fmt(amountIn, side === "buy" ? quoteToken.decimals : base.decimals)} {side === "buy" ? quoteToken.symbol : base.symbol}</Mono>} />
          <Row label="Quoted out" value={<Mono>{fmt(quote.amountOut, outToken.decimals)} {outToken.symbol}</Mono>} />
          <Row label="Minimum out" hint={`after ${slippage}% slippage`} value={<Mono>{fmt(minOut, outToken.decimals)} {outToken.symbol}</Mono>} />
          <Row label="Curve fee" value={<Mono>{fmt(quote.fee, side === "buy" ? quoteToken.decimals : base.decimals)}</Mono>} />
          {quote.amountLeft > 0n && <Row label="Refunded (partial fill)" value={<Mono>{fmt(quote.amountLeft, side === "buy" ? quoteToken.decimals : base.decimals)}</Mono>} />}
          <Row label="Approval" value={<Mono>{side === "buy" ? "quote token → curve (exact)" : "base token → curve (exact)"}</Mono>} />
        </Card>
      )}

      {error && <Note tone="warn">{error}</Note>}
      {last && <Note tone="ok">Transaction confirmed. <TxLink hash={last} /></Note>}
      <p className="tiny">
        Config #{state.configId.toString()} ·{" "}
        <button className="inline" onClick={() => onInspectConfig(state.configId)}>read the launch card →</button>
      </p>
    </div>
  );
};
